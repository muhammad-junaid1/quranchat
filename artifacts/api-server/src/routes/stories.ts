import { Router, type IRouter } from "express";
import { db, storiesTable, usersTable } from "@workspace/db";
import { eq, gt, desc, inArray } from "drizzle-orm";

const router: IRouter = Router();

// Get all active stories (not expired)
router.get("/stories", async (req, res): Promise<void> => {
  const userId = req.query.userId as string;
  const now = new Date();

  const rows = await db
    .select({
      story: storiesTable,
      user: { id: usersTable.id, name: usersTable.name, colorTheme: usersTable.colorTheme, username: usersTable.username },
    })
    .from(storiesTable)
    .leftJoin(usersTable, eq(storiesTable.userId, usersTable.id))
    .where(gt(storiesTable.expiresAt, now))
    .orderBy(desc(storiesTable.createdAt));

  // Group by user
  const grouped: Record<string, { user: typeof rows[0]["user"]; stories: (typeof rows[0]["story"] & { viewed: boolean })[] }> = {};
  for (const row of rows) {
    if (!row.user) continue;
    const uid = row.user.id!;
    if (!grouped[uid]) grouped[uid] = { user: row.user, stories: [] };
    const viewedBy: string[] = JSON.parse(row.story.viewedBy || "[]");
    grouped[uid].stories.push({ ...row.story, viewed: viewedBy.includes(userId || "") });
  }

  res.json(Object.values(grouped));
});

// Create story
router.post("/stories", async (req, res): Promise<void> => {
  const { userId, content } = req.body;
  if (!userId || !content) { res.status(400).json({ error: "userId and content required" }); return; }

  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const [story] = await db.insert(storiesTable).values({
    userId, content,
    expiresAt,
    viewedBy: "[]",
  }).returning();
  res.status(201).json(story);
});

// Mark story as viewed
router.post("/stories/:id/view", async (req, res): Promise<void> => {
  const { userId } = req.body;
  const [story] = await db.select().from(storiesTable).where(eq(storiesTable.id, req.params.id));
  if (!story) { res.status(404).json({ error: "Not found" }); return; }

  const viewedBy: string[] = JSON.parse(story.viewedBy || "[]");
  if (!viewedBy.includes(userId)) {
    viewedBy.push(userId);
    await db.update(storiesTable).set({ viewedBy: JSON.stringify(viewedBy) }).where(eq(storiesTable.id, req.params.id));
  }
  res.sendStatus(204);
});

// Delete story
router.delete("/stories/:id", async (req, res): Promise<void> => {
  const userId = req.query.userId as string;
  await db.delete(storiesTable).where(
    eq(storiesTable.id, req.params.id)
  );
  res.sendStatus(204);
});

export default router;
