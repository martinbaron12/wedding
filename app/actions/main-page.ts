"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";

import { requireAdmin } from "@/app/lib/auth";
import { sanitizePage, type PageContent } from "@/app/lib/page-blocks";
import { pageTag } from "@/app/lib/page-server";
import { db } from "@/db";
import { mainPage } from "@/db/schema";

function invalidatePage(weddingId: number) {
  updateTag(pageTag(weddingId));
  revalidatePath("/");
  revalidatePath("/editor");
}

/** Uloží obsah hlavnej stránky z /editor. */
export async function savePage(content: PageContent): Promise<void> {
  const weddingId = await requireAdmin();
  if (JSON.stringify(content).length > 500_000) throw new Error("Stránka je príliš veľká.");
  const clean = sanitizePage(content);
  if (!clean) throw new Error("Neplatný obsah stránky.");

  await db
    .insert(mainPage)
    .values({ weddingId, content: clean, updatedAt: new Date() })
    .onConflictDoUpdate({ target: mainPage.weddingId, set: { content: clean, updatedAt: new Date() } });
  invalidatePage(weddingId);
}

/** Vráti hlavnú stránku na pôvodný obsah. */
export async function resetPage(): Promise<void> {
  const weddingId = await requireAdmin();
  await db.delete(mainPage).where(eq(mainPage.weddingId, weddingId));
  invalidatePage(weddingId);
}
