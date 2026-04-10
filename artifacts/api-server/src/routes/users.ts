import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq, or, ilike, ne } from "drizzle-orm";
import { getOnlineUsers } from "../lib/websocket";

const router: IRouter = Router();

// Register or sign in (upsert by username)
router.post("/users/register", async (req, res): Promise<void> => {
  const { name, username, colorTheme } = req.body;
  if (!name?.trim() || !username?.trim()) {
    res.status(400).json({ error: "name and username are required" });
    return;
  }
  const clean = username.toLowerCase().trim();

  // Check if username is taken by another user (allow re-login with same credentials)
  const existing = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.username, clean));

  let user;
  if (existing.length > 0) {
    // Update name/color and return
    [user] = await db
      .update(usersTable)
      .set({ name: name.trim(), colorTheme: colorTheme || existing[0].colorTheme, lastSeen: new Date() })
      .where(eq(usersTable.username, clean))
      .returning();
  } else {
    [user] = await db
      .insert(usersTable)
      .values({ name: name.trim(), username: clean, colorTheme: colorTheme || "#0EABF4" })
      .returning();
  }

  res.json(user);
});

// Update profile
router.patch("/users/:id", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const { name, colorTheme } = req.body;
  const updates: Record<string, unknown> = { lastSeen: new Date() };
  if (name) updates.name = name.trim();
  if (colorTheme) updates.colorTheme = colorTheme;

  const [user] = await db
    .update(usersTable)
    .set(updates)
    .where(eq(usersTable.id, id))
    .returning();

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json(user);
});

// Search users
router.get("/users/search", async (req, res): Promise<void> => {
  const q = (req.query.q as string) || "";
  const excludeId = req.query.excludeId as string;

  let users;
  if (!q.trim()) {
    users = await db.select().from(usersTable).limit(50);
  } else {
    users = await db
      .select()
      .from(usersTable)
      .where(
        or(
          ilike(usersTable.name, `%${q}%`),
          ilike(usersTable.username, `%${q}%`)
        )
      )
      .limit(50);
  }

  const onlineIds = new Set(getOnlineUsers());
  const result = users
    .filter((u) => !excludeId || u.id !== excludeId)
    .map((u) => ({ ...u, isOnline: onlineIds.has(u.id) }));

  res.json(result);
});

// Get user by id
router.get("/users/:id", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const onlineIds = new Set(getOnlineUsers());
  res.json({ ...user, isOnline: onlineIds.has(user.id) });
});

// Heartbeat — update lastSeen
router.post("/users/:id/heartbeat", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  await db.update(usersTable).set({ lastSeen: new Date() }).where(eq(usersTable.id, id));
  res.sendStatus(204);
});

export default router;
