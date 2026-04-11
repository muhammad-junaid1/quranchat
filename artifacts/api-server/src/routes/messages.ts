import { Router, type IRouter } from "express";
import { db, messagesTable, conversationMembersTable, usersTable, conversationsTable } from "@workspace/db";
import { eq, desc, inArray, and } from "drizzle-orm";
import { broadcastMessage } from "../lib/websocket";
import { updateStreak } from "./conversations";

const router: IRouter = Router();

// Get messages for a conversation
router.get("/conversations/:id/messages", async (req, res): Promise<void> => {
  const convId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const limit = Math.min(parseInt((req.query.limit as string) || "50"), 100);
  const before = req.query.before as string;

  let query = db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, convId))
    .orderBy(desc(messagesTable.createdAt))
    .limit(limit);

  const messages = await query;
  res.json(messages.reverse());
});

// Send a message
router.post("/conversations/:id/messages", async (req, res): Promise<void> => {
  const convId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const { senderId, type, content, audioDuration, parentMessageId } = req.body;

  if (!senderId || content == null) {
    res.status(400).json({ error: "senderId and content are required" });
    return;
  }

  // Verify sender is a member
  const [membership] = await db
    .select()
    .from(conversationMembersTable)
    .where(
      and(
        eq(conversationMembersTable.conversationId, convId),
        eq(conversationMembersTable.userId, senderId)
      )
    );

  if (!membership) {
    res.status(403).json({ error: "Not a member of this conversation" });
    return;
  }

  const [message] = await db
    .insert(messagesTable)
    .values({
      conversationId: convId,
      senderId,
      type: type || "text",
      content: content || "",
      audioDuration: audioDuration || null,
      status: "delivered",
      parentMessageId: parentMessageId || null,
    })
    .returning();

  // Update conversation lastActivity
  await db
    .update(conversationsTable)
    .set({ lastActivity: new Date() })
    .where(eq(conversationsTable.id, convId));

  // Update streak — only counts for verse type
  await updateStreak(convId, senderId, type || "text").catch(() => {});

  // Get all member IDs for broadcasting
  const members = await db
    .select()
    .from(conversationMembersTable)
    .where(eq(conversationMembersTable.conversationId, convId));

  const memberIds = members.map((m) => m.userId);

  // Get sender info for broadcast
  const [sender] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, senderId));

  // Broadcast to all members except sender
  broadcastMessage(convId, { ...message, sender }, senderId, memberIds);

  res.status(201).json({ ...message, sender });
});

// Mark messages as opened
router.patch("/conversations/:id/messages/opened", async (req, res): Promise<void> => {
  const convId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const { userId } = req.body;

  await db
    .update(messagesTable)
    .set({ status: "opened" })
    .where(
      and(
        eq(messagesTable.conversationId, convId),
        eq(messagesTable.status, "delivered")
      )
    );

  res.sendStatus(204);
});

export default router;
