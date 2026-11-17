"use server";

import { and, count, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { isCategoryColor } from "@/app/guests/categories";
import { requireAdmin } from "@/app/lib/auth";
import { db } from "@/db";
import { guestCategories, guests, type GuestCategoryRow } from "@/db/schema";

/** Správa vlastných kategórií hostí (modal „Kategórie“ na /guests). */

const MAX_CATEGORIES = 30;

function cleanLabel(label: string): string {
  const s = String(label ?? "").trim().slice(0, 60);
  if (!s) throw new Error("Zadaj názov kategórie.");
  return s;
}

function cleanColor(color: string): string {
  if (!isCategoryColor(color)) throw new Error("Neznáma farba.");
  return color;
}

function revalidate() {
  revalidatePath("/guests");
  revalidatePath("/invitations");
  revalidatePath("/seating");
}

export async function createCategory(label: string, color: string): Promise<GuestCategoryRow> {
  const weddingId = await requireAdmin();
  const [{ n, maxOrder }] = await db
    .select({ n: count(), maxOrder: sql<number>`COALESCE(MAX(${guestCategories.orderIndex}), -1)` })
    .from(guestCategories)
    .where(eq(guestCategories.weddingId, weddingId));
  if (n >= MAX_CATEGORIES) throw new Error(`Najviac ${MAX_CATEGORIES} kategórií.`);

  const [row] = await db
    .insert(guestCategories)
    .values({ weddingId, label: cleanLabel(label), color: cleanColor(color), orderIndex: Number(maxOrder) + 1 })
    .returning();
  revalidate();
  return row;
}

export async function updateCategory(id: number, label: string, color: string): Promise<void> {
  const weddingId = await requireAdmin();
  await db
    .update(guestCategories)
    .set({ label: cleanLabel(label), color: cleanColor(color) })
    .where(and(eq(guestCategories.weddingId, weddingId), eq(guestCategories.id, id)));
  revalidate();
}

/** Nové poradie — pole ID v poradí zhora nadol, jedným UPDATE (neon-http nemá transakcie). */
export async function reorderCategories(orderedIds: number[]): Promise<void> {
  const weddingId = await requireAdmin();
  if (orderedIds.length === 0) return;
  const cases = sql.join(
    orderedIds.map((id, idx) => sql`WHEN ${guestCategories.id} = ${id} THEN ${idx}`),
    sql` `,
  );
  await db
    .update(guestCategories)
    .set({ orderIndex: sql`CASE ${cases} ELSE ${guestCategories.orderIndex} END` })
    .where(and(eq(guestCategories.weddingId, weddingId), inArray(guestCategories.id, orderedIds)));
  revalidate();
}

/** Zmaže kategóriu a odoberie ju všetkým hosťom (ostatné kategórie im ostanú). */
export async function deleteCategory(id: number): Promise<void> {
  const weddingId = await requireAdmin();
  const [deleted] = await db
    .delete(guestCategories)
    .where(and(eq(guestCategories.weddingId, weddingId), eq(guestCategories.id, id)))
    .returning({ id: guestCategories.id });
  if (deleted) {
    await db
      .update(guests)
      .set({ categoryIds: sql`array_remove(${guests.categoryIds}, ${deleted.id})` })
      .where(and(eq(guests.weddingId, weddingId), sql`${deleted.id} = ANY(${guests.categoryIds})`));
  }
  revalidate();
}

