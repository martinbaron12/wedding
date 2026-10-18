"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";

import { requireAdmin } from "@/app/lib/auth";
import { sanitizePage, type PageContent } from "@/app/lib/page-blocks";
import { PAGE_TAG } from "@/app/lib/page-server";
import { db } from "@/db";
import { mainPage, DEFAULT_WEDDING_ID } from "@/db/schema";

function invalidatePage() {
  updateTag(PAGE_TAG);
  revalidatePath("/");
  revalidatePath("/editor");
}

/** Uloží obsah hlavnej stránky z /editor. */
export async function savePage(content: PageContent): Promise<void> {
  await requireAdmin();
  if (JSON.stringify(content).length > 500_000) throw new Error("Stránka je príliš veľká.");
  const clean = sanitizePage(content);
  if (!clean) throw new Error("Neplatný obsah stránky.");

  await db
    .insert(mainPage)
    .values({ weddingId: DEFAULT_WEDDING_ID, content: clean, updatedAt: new Date() })
    .onConflictDoUpdate({ target: mainPage.weddingId, set: { content: clean, updatedAt: new Date() } });
  invalidatePage();
}

/** Vráti hlavnú stránku na pôvodný obsah. */
export async function resetPage(): Promise<void> {
  await requireAdmin();
  await db.delete(mainPage).where(eq(mainPage.weddingId, DEFAULT_WEDDING_ID));
  invalidatePage();
}
