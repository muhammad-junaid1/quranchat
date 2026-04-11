import { Router, type IRouter } from "express";
import { db, messageReactionsTable, usersTable, messagesTable, conversationMembersTable } from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";
import { broadcastToConversation } from "../lib/websocket";

const router: IRouter = Router();

// Get reactions for a message
router.get("/messages/:messageId/reactions", async (req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(messageReactionsTable)
    .where(eq(messageReactionsTable.messageId, req.params.messageId));
  res.json(rows);
});

// Toggle reaction
router.post("/messages/:messageId/reactions", async (req, res): Promise<void> => {
  const { userId, emoji } = req.body;
  const messageId = req.params.messageId;
  if (!userId || !emoji) { res.status(400).json({ error: "userId and emoji required" }); return; }

  // Check if already reacted with this emoji
  const existing = await db
    .select()
    .from(messageReactionsTable)
    .where(and(
      eq(messageReactionsTable.messageId, messageId),
      eq(messageReactionsTable.userId, userId),
      eq(messageReactionsTable.emoji, emoji)
    ));

  let action: "added" | "removed";
  if (existing.length > 0) {
    await db.delete(messageReactionsTable).where(eq(messageReactionsTable.id, existing[0].id));
    action = "removed";
  } else {
    await db.insert(messageReactionsTable).values({ messageId, userId, emoji });
    action = "added";
  }

  // Get all reactions for this message
  const allReactions = await db
    .select()
    .from(messageReactionsTable)
    .where(eq(messageReactionsTable.messageId, messageId));

  // Broadcast to conversation members
  const [msg] = await db.select().from(messagesTable).where(eq(messagesTable.id, messageId));
  if (msg) {
    const members = await db
      .select()
      .from(conversationMembersTable)
      .where(eq(conversationMembersTable.conversationId, msg.conversationId));
    const memberIds = members.map((m) => m.userId);
    broadcastToConversation(
      msg.conversationId,
      { type: "reaction:update", messageId, conversationId: msg.conversationId, reactions: allReactions, action },
      undefined,
      memberIds
    );
  }

  res.json({ action, reactions: allReactions });
});

export default router;
