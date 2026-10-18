import { asc, desc, eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";

import { db } from "@/db";
import { customFonts, savedThemes, siteTheme, DEFAULT_WEDDING_ID } from "@/db/schema";

import {
  DEFAULT_THEME,
  isPalette,
  parseTheme,
  type CustomFontRef,
  type Palette,
  type ThemeSettings,
} from "./theme";

export const THEME_TAG = "site-theme";

/**
 * Aktuálny dizajn stránky. Číta ho root layout pri každej stránke,
 * preto je cachovaný (invaliduje sa pri uložení v app/actions/theme.ts).
 * Pri chybe DB alebo neplatných dátach vráti predvolený dizajn —
 * stránka sa kvôli tomu nesmie rozbiť.
 */
export const getTheme = unstable_cache(
  async (): Promise<ThemeSettings> => {
    try {
      const [row] = await db.select().from(siteTheme).where(eq(siteTheme.weddingId, DEFAULT_WEDDING_ID));
      return parseTheme(row) ?? DEFAULT_THEME;
    } catch (err) {
      console.error("Načítanie dizajnu zlyhalo", err);
      return DEFAULT_THEME;
    }
  },
  [THEME_TAG],
  { tags: [THEME_TAG] },
);

/** Vlastné písma (Google Fonts) — tiež v layoute, preto cachované. */
export const getCustomFonts = unstable_cache(
  async (): Promise<CustomFontRef[]> => {
    try {
      return await db
        .select({ id: customFonts.id, family: customFonts.family, cssUrl: customFonts.cssUrl })
        .from(customFonts)
        .orderBy(asc(customFonts.family));
    } catch (err) {
      console.error("Načítanie vlastných písiem zlyhalo", err);
      return [];
    }
  },
  [THEME_TAG, "custom-fonts"],
  { tags: [THEME_TAG] },
);

export type SavedThemeRef = { id: number; name: string; palette: Palette };

/** Farebné témy uložené adminom (iba pre /design, bez cache). */
export async function getSavedThemes(): Promise<SavedThemeRef[]> {
  const rows = await db.select().from(savedThemes).orderBy(desc(savedThemes.createdAt));
  return rows
    .filter((r) => isPalette(r.palette))
    .map((r) => ({ id: r.id, name: r.name, palette: r.palette as Palette }));
}
