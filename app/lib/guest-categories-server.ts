import { and, asc, eq } from "drizzle-orm";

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
 * Overí, že kategória patrí tejto svadbe (ID prichádza z prehliadača).
 * `null` = bez kategórie.
 */
export async function ownCategoryId(weddingId: number, categoryId: number | null): Promise<number | null> {
  if (categoryId === null) return null;
  const [row] = await db
    .select({ id: guestCategories.id })
    .from(guestCategories)
    .where(and(eq(guestCategories.weddingId, weddingId), eq(guestCategories.id, categoryId)));
  if (!row) throw new Error("Neznáma kategória.");
  return row.id;
}
