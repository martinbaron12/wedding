"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";

import { requireAdmin } from "@/app/lib/auth";
import { customFontId, isPalette, parseTheme, type ThemeSettings } from "@/app/lib/theme";
import { themeTag } from "@/app/lib/theme-server";
import { db } from "@/db";
import { customFonts, savedThemes, siteTheme } from "@/db/schema";

function invalidateTheme(weddingId: number) {
  updateTag(themeTag(weddingId));
  revalidatePath("/", "layout");
}

/** Admin uloží dizajn z /design — platí hneď pre celú stránku. */
export async function saveTheme(input: ThemeSettings): Promise<void> {
  const weddingId = await requireAdmin();
  const theme = parseTheme(input);
  if (!theme) throw new Error("Neplatné farby alebo písmo.");

  const fontId = customFontId(theme.font);
  if (fontId != null) {
    const [font] = await db
      .select({ id: customFonts.id })
      .from(customFonts)
      .where(and(eq(customFonts.weddingId, weddingId), eq(customFonts.id, fontId)));
    if (!font) throw new Error("Zvolené vlastné písmo už neexistuje.");
  }

  await db
    .insert(siteTheme)
    .values({ weddingId, ...theme, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: siteTheme.weddingId,
      set: { ...theme, updatedAt: new Date() },
    });

  invalidateTheme(weddingId);
}

/** Vráti stránku na predvolený dizajn z globals.css. */
export async function resetTheme(): Promise<void> {
  const weddingId = await requireAdmin();
  await db.delete(siteTheme).where(eq(siteTheme.weddingId, weddingId));
  invalidateTheme(weddingId);
}

/* ---------- uložené farebné témy ---------- */

export async function createSavedTheme(name: string, palette: string[]) {
  const weddingId = await requireAdmin();
  const cleanName = typeof name === "string" ? name.trim().slice(0, 60) : "";
  if (!cleanName) throw new Error("Zadaj názov témy.");
  if (!isPalette(palette)) throw new Error("Neplatné farby.");

  const [row] = await db
    .insert(savedThemes)
    .values({ weddingId, name: cleanName, palette: palette.map((c) => c.toLowerCase()) })
    .returning();
  revalidatePath("/design");
  return { id: row.id, name: row.name, palette: row.palette };
}

export async function deleteSavedTheme(id: number): Promise<void> {
  const weddingId = await requireAdmin();
  await db
    .delete(savedThemes)
    .where(and(eq(savedThemes.weddingId, weddingId), eq(savedThemes.id, id)));
  revalidatePath("/design");
}

/* ---------- vlastné písma (Google Fonts) ---------- */

const FAMILY = /^[A-Za-z0-9][A-Za-z0-9 ]{0,78}[A-Za-z0-9]$/;

function googleCssUrl(family: string, weights: boolean) {
  const f = family.replace(/ /g, "+");
  return `https://fonts.googleapis.com/css2?family=${f}${weights ? ":wght@400;500;600;700" : ""}&display=swap`;
}

/**
 * Pridá písmo z Google Fonts podľa presného názvu (napr. „Great Vibes").
 * Overí, že ho Google naozaj má — najprv s viacerými hrúbkami, a ak ich
 * písmo nemá, iba v základnej hrúbke.
 */
export async function addCustomFont(family: string) {
  const weddingId = await requireAdmin();
  const clean = typeof family === "string" ? family.trim().replace(/\s+/g, " ") : "";
  if (!FAMILY.test(clean)) {
    throw new Error("Zadaj názov písma presne ako na Google Fonts (písmená, čísla, medzery).");
  }

  let cssUrl: string | null = null;
  for (const weights of [true, false]) {
    const url = googleCssUrl(clean, weights);
    const res = await fetch(url, { cache: "no-store" }).catch(() => null);
    if (res?.ok) {
      cssUrl = url;
      break;
    }
  }
  if (!cssUrl) {
    throw new Error(
      `Písmo „${clean}" sa na Google Fonts nenašlo. Skontroluj názov vrátane veľkých písmen (napr. „Great Vibes").`,
    );
  }

  const [row] = await db
    .insert(customFonts)
    .values({ weddingId, family: clean, cssUrl })
    .onConflictDoNothing({ target: [customFonts.weddingId, customFonts.family] })
    .returning();
  if (!row) throw new Error(`Písmo „${clean}" už je pridané.`);

  invalidateTheme(weddingId);
  revalidatePath("/design");
  return { id: row.id, family: row.family, cssUrl: row.cssUrl };
}

export async function deleteCustomFont(id: number): Promise<void> {
  const weddingId = await requireAdmin();
  const [current] = await db.select({ font: siteTheme.font }).from(siteTheme).where(eq(siteTheme.weddingId, weddingId));
  if (current && customFontId(current.font) === id) {
    throw new Error("Toto písmo stránka práve používa. Najprv ulož iné písmo.");
  }
  await db
    .delete(customFonts)
    .where(and(eq(customFonts.weddingId, weddingId), eq(customFonts.id, id)));
  invalidateTheme(weddingId);
  revalidatePath("/design");
}
