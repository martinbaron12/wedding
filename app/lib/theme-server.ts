import { asc, desc, eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";

import { db } from "@/db";
import { customFonts, savedThemes, siteTheme } from "@/db/schema";

import {
  DEFAULT_THEME,
  isPalette,
  parseTheme,
  type CustomFontRef,
  type Palette,
  type ThemeSettings,
} from "./theme";

/** Cache tag dizajnu (téma + vlastné písma) jednej svadby. */
export const themeTag = (weddingId: number) => `site-theme:${weddingId}`;

/**
 * Aktuálny dizajn stránky. Číta ho root layout pri každej stránke,
 * preto je cachovaný (invaliduje sa pri uložení v app/actions/theme.ts).
 * Pri chybe DB alebo neplatných dátach vráti predvolený dizajn —
 * stránka sa kvôli tomu nesmie rozbiť.
 */
export function getTheme(weddingId: number): Promise<ThemeSettings> {
  return unstable_cache(
    async () => {
      try {
        const [row] = await db.select().from(siteTheme).where(eq(siteTheme.weddingId, weddingId));
        return parseTheme(row) ?? DEFAULT_THEME;
      } catch (err) {
        console.error("Načítanie dizajnu zlyhalo", err);
        return DEFAULT_THEME;
      }
    },
    ["site-theme", String(weddingId)],
    { tags: [themeTag(weddingId)] },
  )();
}

/** Vlastné písma (Google Fonts) — tiež v layoute, preto cachované. */
export function getCustomFonts(weddingId: number): Promise<CustomFontRef[]> {
  return unstable_cache(
    async () => {
      try {
        return await db
          .select({ id: customFonts.id, family: customFonts.family, cssUrl: customFonts.cssUrl })
          .from(customFonts)
          .where(eq(customFonts.weddingId, weddingId))
          .orderBy(asc(customFonts.family));
      } catch (err) {
        console.error("Načítanie vlastných písiem zlyhalo", err);
        return [];
      }
    },
    ["custom-fonts", String(weddingId)],
    { tags: [themeTag(weddingId)] },
  )();
}

export type SavedThemeRef = { id: number; name: string; palette: Palette };

/** Farebné témy uložené adminom (iba pre /design, bez cache). */
export async function getSavedThemes(weddingId: number): Promise<SavedThemeRef[]> {
  const rows = await db
    .select()
    .from(savedThemes)
    .where(eq(savedThemes.weddingId, weddingId))
    .orderBy(desc(savedThemes.createdAt));
  return rows
    .filter((r) => isPalette(r.palette))
    .map((r) => ({ id: r.id, name: r.name, palette: r.palette as Palette }));
}
