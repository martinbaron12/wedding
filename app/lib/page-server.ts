import { eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";

import { db } from "@/db";
import { mainPage } from "@/db/schema";

import { defaultPage, sanitizePage, type PageContent } from "./page-blocks";

/** Cache tag obsahu stránky jednej svadby. */
export const pageTag = (weddingId: number) => `main-page:${weddingId}`;

/** Uložený obsah z DB (cachovaný, invaliduje sa v app/actions/main-page.ts). */
function getSavedContent(weddingId: number): Promise<unknown> {
  return unstable_cache(
    async () => {
      const [row] = await db.select().from(mainPage).where(eq(mainPage.weddingId, weddingId));
      return row?.content ?? null;
    },
    ["main-page", String(weddingId)],
    { tags: [pageTag(weddingId)] },
  )();
}

/**
 * Obsah hlavnej stránky. Kým admin nič neuloží — alebo pri chybe DB —
 * vráti pôvodný obsah (mimo cache, aby zmeny v kóde platili hneď),
 * takže sa stránka nikdy nerozbije.
 */
export async function getPage(weddingId: number): Promise<PageContent> {
  try {
    return sanitizePage(await getSavedContent(weddingId)) ?? defaultPage();
  } catch (err) {
    console.error("Načítanie hlavnej stránky zlyhalo", err);
    return defaultPage();
  }
}
