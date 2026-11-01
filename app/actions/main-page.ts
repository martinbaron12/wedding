"use server";

import { del } from "@vercel/blob";
import { eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";

import { requireAdmin } from "@/app/lib/auth";
import { pageImageUrls, sanitizePage, type PageContent } from "@/app/lib/page-blocks";
import { pageTag } from "@/app/lib/page-server";
import { isOwnBlobUrl } from "@/app/lib/photos-server";
import { db } from "@/db";
import { mainPage } from "@/db/schema";

async function savedContent(weddingId: number): Promise<PageContent | null> {
  const [row] = await db.select({ content: mainPage.content }).from(mainPage).where(eq(mainPage.weddingId, weddingId));
  return row ? sanitizePage(row.content) : null;
}

/**
 * Zmaže z Blobu fotky nahrané v editore, ktoré stránka už nepoužíva.
 * Iba súbory z priečinka stránky — fotky z galérie nechá tak. Chyba
 * úložiska nesmie zablokovať uloženie.
 */
async function deleteUnusedImages(weddingId: number, before: PageContent | null, after: PageContent | null) {
  if (!before) return;
  const kept = new Set(after ? pageImageUrls(after) : []);
  const unused = pageImageUrls(before).filter((u) => !kept.has(u) && isOwnBlobUrl(u, weddingId, "page"));
  if (unused.length === 0) return;
  try {
    await del(unused);
  } catch (err) {
    console.error("Mazanie fotiek stránky z Blobu zlyhalo", err);
  }
}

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

  const before = await savedContent(weddingId);
  await db
    .insert(mainPage)
    .values({ weddingId, content: clean, updatedAt: new Date() })
    .onConflictDoUpdate({ target: mainPage.weddingId, set: { content: clean, updatedAt: new Date() } });
  await deleteUnusedImages(weddingId, before, clean);
  invalidatePage(weddingId);
}

/** Vráti hlavnú stránku na pôvodný obsah. */
export async function resetPage(): Promise<void> {
  const weddingId = await requireAdmin();
  const before = await savedContent(weddingId);
  await db.delete(mainPage).where(eq(mainPage.weddingId, weddingId));
  await deleteUnusedImages(weddingId, before, null);
  invalidatePage(weddingId);
}
