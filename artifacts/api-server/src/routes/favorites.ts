import { Router, type IRouter } from "express";
import { db, favoritesTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";

const router: IRouter = Router();

// Get all favorites for a user
router.get("/favorites", async (req, res): Promise<void> => {
  const userId = req.query.userId as string;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }
  const rows = await db
    .select()
    .from(favoritesTable)
    .where(eq(favoritesTable.userId, userId))
    .orderBy(desc(favoritesTable.createdAt));
  res.json(rows);
});

// Add favorite
router.post("/favorites", async (req, res): Promise<void> => {
  const { userId, surahNum, ayahNum, surahNameEn, surahNameAr, arabic, translation } = req.body;
  if (!userId || !surahNum || !ayahNum) {
    res.status(400).json({ error: "userId, surahNum, ayahNum required" });
    return;
  }
  // Check if already exists
  const existing = await db
    .select()
    .from(favoritesTable)
    .where(and(
      eq(favoritesTable.userId, userId),
      eq(favoritesTable.surahNum, surahNum),
      eq(favoritesTable.ayahNum, ayahNum)
    ));
  if (existing.length > 0) {
    res.json(existing[0]);
    return;
  }
  const [fav] = await db.insert(favoritesTable).values({
    userId, surahNum, ayahNum,
    surahNameEn: surahNameEn || "",
    surahNameAr: surahNameAr || "",
    arabic: arabic || "",
    translation: translation || "",
  }).returning();
  res.status(201).json(fav);
});

// Remove favorite
router.delete("/favorites", async (req, res): Promise<void> => {
  const userId = req.query.userId as string;
  const surahNum = parseInt(req.query.surah as string);
  const ayahNum = parseInt(req.query.ayah as string);
  await db.delete(favoritesTable).where(
    and(
      eq(favoritesTable.userId, userId),
      eq(favoritesTable.surahNum, surahNum),
      eq(favoritesTable.ayahNum, ayahNum)
    )
  );
  res.sendStatus(204);
});

export default router;
