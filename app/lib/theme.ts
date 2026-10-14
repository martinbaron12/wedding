/**
 * Dizajn stránky — predpripravené farebné témy a písma pre /design.
 * Zdieľané medzi serverom (layout, server actions) a klientom (editor).
 *
 * Paleta má 5 farieb v rovnakých rolách ako `--palette-1..5` v globals.css:
 *   1 primárna, 2 najsvetlejšia, 3 svetlá, 4 stredná, 5 tmavá.
 */

export type Palette = [string, string, string, string, string];

export type ThemeSettings = {
  palette: Palette;
  /** Vstavané písmo (`FontId`) alebo vlastné z Google Fonts (`custom:<id>`). */
  font: string;
};

/** Vlastné písmo z DB (tabuľka custom_fonts) — stačí to, čo treba na zobrazenie. */
export type CustomFontRef = { id: number; family: string; cssUrl: string };

export const PALETTE_ROLES = [
  "Primárna",
  "Najsvetlejšia",
  "Svetlá",
  "Stredná",
  "Tmavá",
] as const;

export const THEME_PRESETS: { id: string; label: string; palette: Palette }[] = [
  {
    id: "blue",
    label: "Nebeská modrá (pôvodná)",
    palette: ["#5e88ba", "#d6eaf5", "#b3d1ee", "#7aa5e0", "#4a6399"],
  },
  {
    id: "dusty-blue",
    label: "Tlmená modrá",
    palette: ["#778aa1", "#d8e6ed", "#becedd", "#90a7c9", "#6f7d99"],
  },
  {
    id: "sage",
    label: "Šalviová zelená",
    palette: ["#7c9a7e", "#e6efe3", "#c9dbc6", "#9fbb9d", "#4f6b52"],
  },
  {
    id: "blush",
    label: "Pudrová ružová",
    palette: ["#c27d8e", "#f7e6ea", "#efc9d2", "#dc9fae", "#8a4b5c"],
  },
  {
    id: "terracotta",
    label: "Terakota",
    palette: ["#c0714f", "#f6e5dc", "#ecc6b2", "#d9967a", "#7f4430"],
  },
  {
    id: "lavender",
    label: "Levanduľa",
    palette: ["#8b7fb8", "#ece8f6", "#d3cbec", "#a99dd6", "#5a4f86"],
  },
  {
    id: "champagne",
    label: "Šampanské a zlato",
    palette: ["#b08d57", "#f5eddf", "#e6d4b3", "#cdb07f", "#6f5532"],
  },
  {
    id: "burgundy",
    label: "Bordová",
    palette: ["#8e3b4a", "#f3e1e4", "#e2bcc3", "#b56a78", "#5a1f2b"],
  },
];

/** Písma — každé je načítané v layout.tsx cez next/font (CSS premenná). */
export const FONTS = [
  { id: "playfair", label: "Playfair Display", cssVar: "--font-playfair" },
  { id: "cormorant", label: "Cormorant Garamond", cssVar: "--font-cormorant" },
  { id: "lora", label: "Lora", cssVar: "--font-lora" },
  { id: "eb-garamond", label: "EB Garamond", cssVar: "--font-eb-garamond" },
  { id: "montserrat", label: "Montserrat (moderné)", cssVar: "--font-montserrat" },
  { id: "nunito", label: "Nunito (jemné, zaoblené)", cssVar: "--font-nunito" },
] as const;

export type FontId = (typeof FONTS)[number]["id"];

export const DEFAULT_THEME: ThemeSettings = {
  palette: THEME_PRESETS[0].palette,
  font: "playfair",
};

const HEX = /^#[0-9a-f]{6}$/i;

const CUSTOM_FONT = /^custom:(\d+)$/;

/** ID vlastného písma z hodnoty `custom:<id>`, inak null. */
export function customFontId(font: string): number | null {
  const m = CUSTOM_FONT.exec(font);
  return m ? Number(m[1]) : null;
}

export function isPalette(palette: unknown): palette is Palette {
  return (
    Array.isArray(palette) &&
    palette.length === 5 &&
    palette.every((c) => typeof c === "string" && HEX.test(c))
  );
}

/** Overí a znormalizuje (napr. dáta z DB alebo z klienta). */
export function parseTheme(input: { palette?: unknown; font?: unknown } | null | undefined): ThemeSettings | null {
  if (!input) return null;
  const { palette, font } = input;
  if (!isPalette(palette) || typeof font !== "string") return null;
  if (!FONTS.some((f) => f.id === font) && customFontId(font) == null) return null;
  return {
    palette: palette.map((c) => c.toLowerCase()) as Palette,
    font,
  };
}

export function fontCssVar(font: FontId): string {
  return FONTS.find((f) => f.id === font)?.cssVar ?? "--font-playfair";
}

/** Hodnota pre `font-family` — vstavané cez CSS premennú, vlastné menom. */
export function fontFamilyValue(font: string, customFonts: CustomFontRef[]): string {
  const id = customFontId(font);
  if (id != null) {
    const custom = customFonts.find((f) => f.id === id);
    // Zmazané/neznáme vlastné písmo → predvolené.
    return custom ? `"${custom.family}"` : "var(--font-playfair)";
  }
  return `var(${fontCssVar(font as FontId)})`;
}

/** CSS premenné, ktoré prepíšu predvolené hodnoty z globals.css. */
export function themeCssVars(
  theme: ThemeSettings,
  customFonts: CustomFontRef[] = [],
): Record<string, string> {
  return {
    "--palette-1": theme.palette[0],
    "--palette-2": theme.palette[1],
    "--palette-3": theme.palette[2],
    "--palette-4": theme.palette[3],
    "--palette-5": theme.palette[4],
    "--font-main": fontFamilyValue(theme.font, customFonts),
  };
}

export function themeCss(theme: ThemeSettings, customFonts: CustomFontRef[] = []): string {
  const vars = Object.entries(themeCssVars(theme, customFonts))
    .map(([k, v]) => `${k}:${v};`)
    .join("");
  return `:root{${vars}}`;
}
