import { Router, type IRouter } from "express";
import { db, conversationsTable, conversationMembersTable, usersTable, messagesTable } from "@workspace/db";
import { eq, and, inArray, desc, sql } from "drizzle-orm";
import { getOnlineUsers } from "../lib/websocket";

const router: IRouter = Router();

// Get all conversations for a user
router.get("/conversations", async (req, res): Promise<void> => {
  const userId = req.query.userId as string;
  if (!userId) {
    res.status(400).json({ error: "userId is required" });
    return;
  }

  // Get all conversation IDs for this user
  const memberships = await db
    .select()
    .from(conversationMembersTable)
    .where(eq(conversationMembersTable.userId, userId));

  if (memberships.length === 0) {
    res.json([]);
    return;
  }

  const convIds = memberships.map((m) => m.conversationId);

  const conversations = await db
    .select()
    .from(conversationsTable)
    .where(inArray(conversationsTable.id, convIds))
    .orderBy(desc(conversationsTable.lastActivity));

  // For each conversation, get members + last message + streaks
  const onlineIds = new Set(getOnlineUsers());

  const result = await Promise.all(
    conversations.map(async (conv) => {
      const members = await db
        .select()
        .from(conversationMembersTable)
        .where(eq(conversationMembersTable.conversationId, conv.id));

      const memberUserIds = members.map((m) => m.userId);
      const users = await db
        .select()
        .from(usersTable)
        .where(inArray(usersTable.id, memberUserIds));

      const [lastMessage] = await db
        .select()
        .from(messagesTable)
        .where(eq(messagesTable.conversationId, conv.id))
        .orderBy(desc(messagesTable.createdAt))
        .limit(1);

      const myMembership = members.find((m) => m.userId === userId);

      return {
        ...conv,
        members: users.map((u) => ({ ...u, isOnline: onlineIds.has(u.id) })),
        lastMessage: lastMessage || null,
        streak: myMembership?.streak ?? 0,
        lastStreakDate: myMembership?.lastStreakDate ?? null,
      };
    })
  );

  res.json(result);
});

// Create conversation
router.post("/conversations", async (req, res): Promise<void> => {
  const { creatorId, participantIds, isGroup, name } = req.body;

  if (!creatorId || !participantIds?.length) {
    res.status(400).json({ error: "creatorId and participantIds are required" });
    return;
  }

  const allIds: string[] = [creatorId, ...participantIds.filter((id: string) => id !== creatorId)];
  const isGroupConv = isGroup || allIds.length > 2;

  // Check if 1:1 conversation already exists
  if (!isGroupConv) {
    const otherId = allIds.find((id) => id !== creatorId);
    if (otherId) {
      // Find existing DM
      const creatorConvs = await db
        .select()
        .from(conversationMembersTable)
        .where(eq(conversationMembersTable.userId, creatorId));

      for (const m of creatorConvs) {
        const otherMember = await db
          .select()
          .from(conversationMembersTable)
          .where(
            and(
              eq(conversationMembersTable.conversationId, m.conversationId),
              eq(conversationMembersTable.userId, otherId)
            )
          );
        if (otherMember.length > 0) {
          // Check it's only 2 members
          const allMembers = await db
            .select()
            .from(conversationMembersTable)
            .where(eq(conversationMembersTable.conversationId, m.conversationId));
          if (allMembers.length === 2) {
            const conv = await db
              .select()
              .from(conversationsTable)
              .where(eq(conversationsTable.id, m.conversationId));
            res.json({ ...conv[0], existing: true });
            return;
          }
        }
      }
    }
  }

  const [conv] = await db
    .insert(conversationsTable)
    .values({ isGroup: isGroupConv, name: name || null })
    .returning();

  // Add all members
  await db.insert(conversationMembersTable).values(
    allIds.map((uid) => ({ conversationId: conv.id, userId: uid }))
  );

  const users = await db
    .select()
    .from(usersTable)
    .where(inArray(usersTable.id, allIds));

  res.status(201).json({ ...conv, members: users, lastMessage: null, streak: 0 });
});

// Update streak when a message is sent
export async function updateStreak(conversationId: string, senderId: string): Promise<void> {
  const today = new Date().toISOString().split("T")[0];

  const [membership] = await db
    .select()
    .from(conversationMembersTable)
    .where(
      and(
        eq(conversationMembersTable.conversationId, conversationId),
        eq(conversationMembersTable.userId, senderId)
      )
    );

  if (!membership) return;

  const lastDate = membership.lastStreakDate;

  if (!lastDate) {
    // First message ever
    await db
      .update(conversationMembersTable)
      .set({ streak: 1, lastStreakDate: today })
      .where(
        and(
          eq(conversationMembersTable.conversationId, conversationId),
          eq(conversationMembersTable.userId, senderId)
        )
      );
    return;
  }

  const last = new Date(lastDate);
  const todayDate = new Date(today);
  const diffDays = Math.floor((todayDate.getTime() - last.getTime()) / 86400000);

  if (diffDays === 0) {
    // Same day, no change
    return;
  } else if (diffDays === 1) {
    // Consecutive day — increment
    await db
      .update(conversationMembersTable)
      .set({ streak: (membership.streak || 0) + 1, lastStreakDate: today })
      .where(
        and(
          eq(conversationMembersTable.conversationId, conversationId),
          eq(conversationMembersTable.userId, senderId)
        )
      );
  } else {
    // Streak broken
    await db
      .update(conversationMembersTable)
      .set({ streak: 1, lastStreakDate: today })
      .where(
        and(
          eq(conversationMembersTable.conversationId, conversationId),
          eq(conversationMembersTable.userId, senderId)
        )
      );
  }
}

export default router;
