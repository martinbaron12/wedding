import { eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";

import { db } from "@/db";
import { mainPage, DEFAULT_WEDDING_ID } from "@/db/schema";

import { defaultPage, sanitizePage, type PageContent } from "./page-blocks";

export const PAGE_TAG = "main-page";

/** Uložený obsah z DB (cachovaný, invaliduje sa v app/actions/main-page.ts). */
const getSavedContent = unstable_cache(
  async (): Promise<unknown> => {
    const [row] = await db.select().from(mainPage).where(eq(mainPage.weddingId, DEFAULT_WEDDING_ID));
    return row?.content ?? null;
  },
  [PAGE_TAG],
  { tags: [PAGE_TAG] },
);

/**
 * Obsah hlavnej stránky. Kým admin nič neuloží — alebo pri chybe DB —
 * vráti pôvodný obsah (mimo cache, aby zmeny v kóde platili hneď),
 * takže sa stránka nikdy nerozbije.
 */
export async function getPage(): Promise<PageContent> {
  try {
    return sanitizePage(await getSavedContent()) ?? defaultPage();
  } catch (err) {
    console.error("Načítanie hlavnej stránky zlyhalo", err);
    return defaultPage();
  }
}
