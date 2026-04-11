import { pgTable, text, timestamp, uuid, boolean, integer } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

// User reflections on specific verses
export const reflectionsTable = pgTable("reflections", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  surahNum: integer("surah_num").notNull(),
  ayahNum: integer("ayah_num").notNull(),
  text: text("text").notNull(),
  isPublic: boolean("is_public").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
export type Reflection = typeof reflectionsTable.$inferSelect;

// User favourites (bookmarked verses)
export const favoritesTable = pgTable("favorites", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  surahNum: integer("surah_num").notNull(),
  ayahNum: integer("ayah_num").notNull(),
  surahNameEn: text("surah_name_en").notNull(),
  surahNameAr: text("surah_name_ar").notNull(),
  arabic: text("arabic").notNull(),
  translation: text("translation").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export type Favorite = typeof favoritesTable.$inferSelect;

// Stories (verse posts, 24h expiry)
export const storiesTable = pgTable("stories", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  content: text("content").notNull(), // JSON VerseShare
  viewedBy: text("viewed_by").notNull().default("[]"), // JSON array of userIds
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
export type Story = typeof storiesTable.$inferSelect;
