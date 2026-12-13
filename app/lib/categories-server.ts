import { eq } from "drizzle-orm";

import { resolveCategories, type CategoryKey, type ChecklistCategory } from "@/app/lib/checklist";
import { db } from "@/db";
import { weddings } from "@/db/schema";

/** Kategórie svadby (vlastné alebo predvolené). */
export async function loadCategories(weddingId: number): Promise<ChecklistCategory[]> {
  const [row] = await db.select({ categories: weddings.categories }).from(weddings).where(eq(weddings.id, weddingId));
  return resolveCategories(row?.categories);
}

export async function assertCategory(weddingId: number, key: unknown): Promise<CategoryKey> {
  if (typeof key !== "string" || !(await loadCategories(weddingId)).some((c) => c.key === key)) throw new Error("Neznáma kategória.");
  return key;
}
