import { Router, type IRouter } from "express";
import { db, reflectionsTable, usersTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";

const router: IRouter = Router();

// Create reflection
router.post("/reflections", async (req, res): Promise<void> => {
  const { userId, surahNum, ayahNum, text, isPublic } = req.body;
  if (!userId || !surahNum || !ayahNum || !text?.trim()) {
    res.status(400).json({ error: "userId, surahNum, ayahNum, text are required" });
    return;
  }
  const [r] = await db.insert(reflectionsTable).values({
    userId, surahNum, ayahNum,
    text: text.trim(),
    isPublic: !!isPublic,
  }).returning();
  res.status(201).json(r);
});

// Get own reflections for a verse
router.get("/reflections", async (req, res): Promise<void> => {
  const userId = req.query.userId as string;
  const surahNum = parseInt(req.query.surah as string);
  const ayahNum = parseInt(req.query.ayah as string);

  const conditions = [];
  if (surahNum && ayahNum) {
    conditions.push(eq(reflectionsTable.surahNum, surahNum));
    conditions.push(eq(reflectionsTable.ayahNum, ayahNum));
  }

  // Public reflections for the verse (or own reflections)
  const rows = await db
    .select({
      reflection: reflectionsTable,
      user: { id: usersTable.id, name: usersTable.name, colorTheme: usersTable.colorTheme },
    })
    .from(reflectionsTable)
    .leftJoin(usersTable, eq(reflectionsTable.userId, usersTable.id))
    .where(
      and(
        eq(reflectionsTable.surahNum, surahNum),
        eq(reflectionsTable.ayahNum, ayahNum),
      )
    )
    .orderBy(desc(reflectionsTable.createdAt));

  // Filter: public or own
  const result = rows.filter((r) => r.reflection.isPublic || r.reflection.userId === userId);
  res.json(result);
});

// Get my reflections (all)
router.get("/reflections/mine", async (req, res): Promise<void> => {
  const userId = req.query.userId as string;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }
  const rows = await db
    .select()
    .from(reflectionsTable)
    .where(eq(reflectionsTable.userId, userId))
    .orderBy(desc(reflectionsTable.createdAt));
  res.json(rows);
});

// Update reflection
router.patch("/reflections/:id", async (req, res): Promise<void> => {
  const { text, isPublic, userId } = req.body;
  const id = req.params.id;
  const [r] = await db
    .update(reflectionsTable)
    .set({ text: text?.trim(), isPublic, updatedAt: new Date() })
    .where(and(eq(reflectionsTable.id, id), eq(reflectionsTable.userId, userId)))
    .returning();
  if (!r) { res.status(404).json({ error: "Not found" }); return; }
  res.json(r);
});

// Delete reflection
router.delete("/reflections/:id", async (req, res): Promise<void> => {
  const userId = req.query.userId as string;
  await db.delete(reflectionsTable).where(
    and(eq(reflectionsTable.id, req.params.id), eq(reflectionsTable.userId, userId))
  );
  res.sendStatus(204);
});

export default router;
