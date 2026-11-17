import { and, asc, eq, inArray } from "drizzle-orm";

import { DEFAULT_CATEGORIES } from "@/app/guests/categories";
import { db } from "@/db";
import { guestCategories, type GuestCategoryRow } from "@/db/schema";

/** Kategórie hostí svadby v poradí, v akom ich admin zoradil. */
export async function getGuestCategories(weddingId: number): Promise<GuestCategoryRow[]> {
  return db
    .select()
    .from(guestCategories)
    .where(eq(guestCategories.weddingId, weddingId))
    .orderBy(asc(guestCategories.orderIndex), asc(guestCategories.id));
}

/** Nová svadba dostane predvolené kategórie (dajú sa potom zmeniť). */
export async function seedDefaultCategories(weddingId: number): Promise<void> {
  await db.insert(guestCategories).values(
    DEFAULT_CATEGORIES.map((c, i) => ({ weddingId, label: c.label, color: c.color, orderIndex: i })),
  );
}

/**
 * Overí, že kategórie patria tejto svadbe (ID prichádzajú z prehliadača),
 * a vráti ich bez duplicít v poradí kategórií. Prázdne = bez kategórie.
 */
export async function ownCategoryIds(weddingId: number, categoryIds: number[]): Promise<number[]> {
  const wanted = new Set((Array.isArray(categoryIds) ? categoryIds : []).filter(Number.isInteger));
  if (wanted.size === 0) return [];
  const rows = await db
    .select({ id: guestCategories.id })
    .from(guestCategories)
    .where(and(eq(guestCategories.weddingId, weddingId), inArray(guestCategories.id, [...wanted])))
    .orderBy(asc(guestCategories.orderIndex), asc(guestCategories.id));
  if (rows.length !== wanted.size) throw new Error("Neznáma kategória.");
  return rows.map((r) => r.id);
}
