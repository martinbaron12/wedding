/**
 * Dizajn bezplatného odpočtu — typy, písma, šablóny a validácia.
 * Zdieľané klientom (editor, náhľad) aj serverom (uloženie, OG obrázok).
 */

import { isLang, type Lang } from "./i18n";

export const KINDS = ["countdown", "save-the-date"] as const;
export const LAYOUTS = ["center", "editorial", "top", "arch", "circle", "polaroid"] as const;
export const DIGITS = ["cards", "glass", "plain", "circles", "outline", "line", "days"] as const;
export const FRAMES = ["none", "thin", "double", "inset", "corners", "rounded", "dashed", "deco", "arch"] as const;
export const ORNAMENTS = ["none", "leaves", "flowers", "stars", "hearts", "confetti", "rings", "sparkle", "waves", "petals", "dots"] as const;
export const DATE_STYLES = ["long", "dots", "numeric"] as const;

export type Kind = (typeof KINDS)[number];
export type Layout = (typeof LAYOUTS)[number];
export type Digits = (typeof DIGITS)[number];
export type Frame = (typeof FRAMES)[number];
export type Ornament = (typeof ORNAMENTS)[number];
export type DateStyle = (typeof DATE_STYLES)[number];

/** Rozloženia, kde je fotka v „okne“ (inak je fotka na pozadí). */
export const WINDOW_LAYOUTS: Layout[] = ["top", "arch", "circle", "polaroid"];

/* ------------------------------------------------------------------ */
/* Písma                                                               */
/* ------------------------------------------------------------------ */

export type FontDef = {
  id: string;
  label: string;
  /** CSS premenná z next/font (app/layout.tsx alebo app/odpocet/fonts.ts). */
  cssVar: string;
  /** Rodina v Google Fonts — pre OG obrázok (Satori potrebuje TTF). */
  google: string;
  /** Váha pre OG obrázok. */
  weight: number;
  kind: "serif" | "script" | "sans" | "display";
  /** Opticky menšie písma (script) sa zväčšia, aby boli mená rovnako výrazné. */
  optical: number;
};

export const FONTS: FontDef[] = [
  { id: "playfair", label: "Playfair Display", cssVar: "--font-playfair", google: "Playfair Display", weight: 400, kind: "serif", optical: 1 },
  { id: "cormorant", label: "Cormorant", cssVar: "--font-cormorant", google: "Cormorant Garamond", weight: 500, kind: "serif", optical: 1.12 },
  { id: "bodoni", label: "Bodoni Moda", cssVar: "--font-cd-bodoni", google: "Bodoni Moda", weight: 400, kind: "serif", optical: 1 },
  { id: "dmserif", label: "DM Serif", cssVar: "--font-cd-dmserif", google: "DM Serif Display", weight: 400, kind: "serif", optical: 1 },
  { id: "fraunces", label: "Fraunces", cssVar: "--font-cd-fraunces", google: "Fraunces", weight: 400, kind: "serif", optical: 1 },
  { id: "instrument", label: "Instrument Serif", cssVar: "--font-cd-instrument", google: "Instrument Serif", weight: 400, kind: "serif", optical: 1.1 },
  { id: "lora", label: "Lora", cssVar: "--font-lora", google: "Lora", weight: 400, kind: "serif", optical: 0.95 },
  { id: "ebgaramond", label: "EB Garamond", cssVar: "--font-eb-garamond", google: "EB Garamond", weight: 400, kind: "serif", optical: 1.05 },
  { id: "cinzel", label: "Cinzel", cssVar: "--font-cd-cinzel", google: "Cinzel", weight: 400, kind: "display", optical: 0.85 },
  { id: "marcellus", label: "Marcellus", cssVar: "--font-cd-marcellus", google: "Marcellus", weight: 400, kind: "display", optical: 0.95 },
  { id: "abril", label: "Abril Fatface", cssVar: "--font-cd-abril", google: "Abril Fatface", weight: 400, kind: "display", optical: 0.95 },
  { id: "greatvibes", label: "Great Vibes", cssVar: "--font-cd-greatvibes", google: "Great Vibes", weight: 400, kind: "script", optical: 1.3 },
  { id: "pinyon", label: "Pinyon Script", cssVar: "--font-cd-pinyon", google: "Pinyon Script", weight: 400, kind: "script", optical: 1.2 },
  { id: "parisienne", label: "Parisienne", cssVar: "--font-cd-parisienne", google: "Parisienne", weight: 400, kind: "script", optical: 1.2 },
  { id: "dancing", label: "Dancing Script", cssVar: "--font-cd-dancing", google: "Dancing Script", weight: 500, kind: "script", optical: 1.15 },
  { id: "caveat", label: "Caveat", cssVar: "--font-cd-caveat", google: "Caveat", weight: 500, kind: "script", optical: 1.25 },
  { id: "montserrat", label: "Montserrat", cssVar: "--font-montserrat", google: "Montserrat", weight: 400, kind: "sans", optical: 0.85 },
  { id: "nunito", label: "Nunito", cssVar: "--font-nunito", google: "Nunito", weight: 400, kind: "sans", optical: 0.9 },
  { id: "josefin", label: "Josefin Sans", cssVar: "--font-cd-josefin", google: "Josefin Sans", weight: 400, kind: "sans", optical: 0.9 },
  { id: "space", label: "Space Grotesk", cssVar: "--font-cd-space", google: "Space Grotesk", weight: 400, kind: "sans", optical: 0.85 },
  { id: "syne", label: "Syne", cssVar: "--font-cd-syne", google: "Syne", weight: 700, kind: "display", optical: 0.8 },
  { id: "bebas", label: "Bebas Neue", cssVar: "--font-cd-bebas", google: "Bebas Neue", weight: 400, kind: "display", optical: 1.05 },
];

const FONT_BY_ID = new Map(FONTS.map((f) => [f.id, f]));

export function fontDef(id: string): FontDef {
  return FONT_BY_ID.get(id) ?? FONTS[0];
}

export function fontFamily(id: string): string {
  const f = fontDef(id);
  const fallback = f.kind === "sans" || f.kind === "display" ? "system-ui, sans-serif" : "Georgia, serif";
  return `var(${f.cssVar}), ${fallback}`;
}

/* ------------------------------------------------------------------ */
/* Dáta                                                                */
/* ------------------------------------------------------------------ */

export type Style = {
  layout: Layout;
  digits: Digits;
  frame: Frame;
  ornament: Ornament;
  bg: string;
  /** Druhá farba prechodu, `null` = jednofarebné pozadie. */
  bg2: string | null;
  text: string;
  accent: string;
  nameFont: string;
  bodyFont: string;
  /** Násobok veľkosti mien (0.6–1.6). */
  nameScale: number;
  /** Násobok veľkosti ostatného textu (0.8–1.3). */
  textScale: number;
  uppercase: boolean;
  dateStyle: DateStyle;
  showSeconds: boolean;
  /** Stmavenie fotky na pozadí (0–0.9). */
  overlay: number;
  /** Výrez fotky — vertikálna pozícia v % (0 = hore). */
  focusY: number;
};

import type { CustomDesign } from "./custom";

export type CountdownData = {
  kind: Kind;
  lang: Lang;
  name1: string;
  name2: string;
  joiner: string;
  /** `YYYY-MM-DD` */
  date: string;
  /** `HH:MM` alebo prázdne (celý deň). */
  time: string;
  timeZone: string;
  place: string;
  message: string;
  template: string;
  style: Style;
  image: string | null;
  /** Vlastný dizajn namiesto šablóny (stránka z blokov alebo voľný plagát). */
  custom?: CustomDesign | null;
};

export const LIMITS = { name: 40, joiner: 8, place: 90, message: 200 };

/* ------------------------------------------------------------------ */
/* Šablóny                                                             */
/* ------------------------------------------------------------------ */

const base: Style = {
  layout: "center",
  digits: "cards",
  frame: "none",
  ornament: "none",
  bg: "#ffffff",
  bg2: null,
  text: "#222222",
  accent: "#b08d57",
  nameFont: "playfair",
  bodyFont: "montserrat",
  nameScale: 1,
  textScale: 1,
  uppercase: false,
  dateStyle: "long",
  showSeconds: true,
  overlay: 0.35,
  focusY: 50,
};

export type Template = { id: string; name: string; style: Style; kind?: Kind; tag?: string };

const t = (id: string, name: string, s: Partial<Style>, extra: Partial<Template> = {}): Template => ({
  id,
  name,
  style: { ...base, ...s },
  ...extra,
});

export const TEMPLATES: Template[] = [
  t("botanical", "Botanical", {
    bg: "#eef1e8", bg2: "#dde5d1", text: "#3d4a33", accent: "#7d8f69",
    nameFont: "cormorant", bodyFont: "marcellus", digits: "plain", frame: "inset", ornament: "leaves", nameScale: 1.05,
  }),
  t("midnight", "Midnight Gold", {
    bg: "#0f1a2e", bg2: "#22365a", text: "#f4ead2", accent: "#d4af6a",
    nameFont: "greatvibes", bodyFont: "cinzel", digits: "outline", frame: "deco", ornament: "stars",
  }),
  t("blush", "Blush", {
    bg: "#fcefed", bg2: "#f5d3d0", text: "#7a3b45", accent: "#c98b8f",
    nameFont: "parisienne", bodyFont: "lora", digits: "circles", frame: "rounded", ornament: "flowers",
  }),
  t("editorial", "Editorial", {
    bg: "#f2efe9", text: "#111111", accent: "#c2452d",
    nameFont: "bodoni", bodyFont: "space", digits: "plain", layout: "editorial", uppercase: true, nameScale: 1.1, dateStyle: "dots",
  }, { tag: "new" }),
  t("dream", "Pastel Dream", {
    bg: "#fde2f3", bg2: "#c9e4ff", text: "#4b3f72", accent: "#8b6fd1",
    nameFont: "dmserif", bodyFont: "nunito", digits: "glass", ornament: "sparkle",
  }, { tag: "hot" }),
  t("arch", "Sage Arch", {
    bg: "#e9ece4", text: "#34402c", accent: "#8a9a74",
    nameFont: "cormorant", bodyFont: "marcellus", layout: "arch", digits: "plain", ornament: "leaves", nameScale: 0.95,
  }),
  t("terracotta", "Terracotta", {
    bg: "#f3e3d3", bg2: "#ead0b8", text: "#6b3420", accent: "#c0623a",
    nameFont: "fraunces", bodyFont: "josefin", digits: "cards", frame: "arch", nameScale: 0.95,
  }),
  t("noir", "Noir", {
    bg: "#0b0b0b", bg2: "#1c1c1c", text: "#f5f5f5", accent: "#bfa37a",
    nameFont: "bebas", bodyFont: "space", digits: "line", layout: "editorial", uppercase: true, frame: "thin", nameScale: 1.15, dateStyle: "dots",
  }),
  t("polaroid", "Polaroid", {
    bg: "#f4efe6", text: "#2d2a26", accent: "#c2452d",
    nameFont: "caveat", bodyFont: "josefin", layout: "polaroid", digits: "plain", ornament: "hearts",
  }, { tag: "photo" }),
  t("retro", "Retro 70s", {
    bg: "#f6c453", bg2: "#ef8d32", text: "#4a2511", accent: "#b23a1b",
    nameFont: "abril", bodyFont: "josefin", digits: "circles", ornament: "waves", frame: "double", nameScale: 0.95,
  }),
  t("champagne", "Champagne", {
    bg: "#f8f1e5", bg2: "#ecdcc0", text: "#5b4632", accent: "#b8924a",
    nameFont: "greatvibes", bodyFont: "cinzel", digits: "outline", frame: "deco", ornament: "rings",
  }),
  t("golden", "Golden Hour", {
    bg: "#3b2a1f", bg2: "#c98b5a", text: "#fff8ee", accent: "#f3d9a4",
    nameFont: "pinyon", bodyFont: "cormorant", digits: "glass", overlay: 0.4, ornament: "sparkle",
  }, { tag: "photo" }),
  t("minimal", "Minimal", {
    bg: "#fafaf7", text: "#1c1c1c", accent: "#1c1c1c",
    nameFont: "instrument", bodyFont: "josefin", digits: "line", frame: "thin", nameScale: 1.05,
  }),
  t("circle", "Modern Circle", {
    bg: "#ffffff", bg2: "#f3eee9", text: "#1e2a3a", accent: "#e0a3a0",
    nameFont: "syne", bodyFont: "space", layout: "circle", digits: "cards", ornament: "confetti", nameScale: 0.85,
  }, { tag: "photo" }),
  t("lavender", "Lavender", {
    bg: "#efe9f7", bg2: "#ddd1f0", text: "#4d3b6b", accent: "#9a83c4",
    nameFont: "pinyon", bodyFont: "cormorant", digits: "plain", frame: "corners", ornament: "flowers",
  }),
  t("riviera", "Riviera", {
    bg: "#f7fbff", bg2: "#d7e8fb", text: "#12397a", accent: "#e6b422",
    nameFont: "dancing", bodyFont: "montserrat", digits: "cards", frame: "dashed", ornament: "waves",
  }),
  t("winter", "Winter Frost", {
    bg: "#eaf2f8", bg2: "#c6d8ea", text: "#24405e", accent: "#7aa5c9",
    nameFont: "cinzel", bodyFont: "lora", digits: "glass", ornament: "sparkle", uppercase: true, nameScale: 0.9, frame: "thin",
  }),
  t("neon", "Neon Party", {
    bg: "#14002b", bg2: "#3a0066", text: "#ffe8fb", accent: "#ff4fd8",
    nameFont: "syne", bodyFont: "space", digits: "outline", ornament: "confetti", uppercase: true, nameScale: 0.85,
  }),
  t("photo-top", "Photo Story", {
    bg: "#fbf8f3", text: "#2f2a25", accent: "#a67c52",
    nameFont: "playfair", bodyFont: "josefin", layout: "top", digits: "plain", dateStyle: "dots",
  }, { tag: "photo" }),
  t("std-classic", "Save the Date", {
    bg: "#fffdf8", bg2: "#f3ead9", text: "#3a3226", accent: "#a8854a",
    nameFont: "greatvibes", bodyFont: "cormorant", digits: "days", frame: "double", ornament: "none", nameScale: 1.05,
  }, { kind: "save-the-date" }),
  t("eucalyptus", "Eucalyptus", {
    bg: "#f4f6f1", bg2: "#e3eadf", text: "#2f4a3e", accent: "#6f8f7f",
    nameFont: "pinyon", bodyFont: "josefin", layout: "circle", digits: "circles", ornament: "leaves",
  }, { tag: "photo" }),
  t("burgundy", "Burgundy Velvet", {
    bg: "#4a0f1f", bg2: "#6e1a2f", text: "#f8e9dc", accent: "#d9a86c",
    nameFont: "parisienne", bodyFont: "cinzel", digits: "outline", frame: "deco", ornament: "flowers",
  }),
  t("emerald", "Emerald Gatsby", {
    bg: "#0e3b2e", bg2: "#155443", text: "#f3ead3", accent: "#d4b26a",
    nameFont: "cinzel", bodyFont: "marcellus", uppercase: true, digits: "outline", frame: "deco", ornament: "sparkle", nameScale: 0.85,
  }, { tag: "new" }),
  t("boho", "Boho Sunset", {
    bg: "#f7e1cf", bg2: "#e9b9a0", text: "#5a3122", accent: "#b5654a",
    nameFont: "fraunces", bodyFont: "josefin", layout: "arch", digits: "plain", ornament: "leaves",
  }, { tag: "photo" }),
  t("tuscany", "Tuscany", {
    bg: "#f5ecd9", bg2: "#e8d3a9", text: "#5b4325", accent: "#9b6b2f",
    nameFont: "dmserif", bodyFont: "lora", digits: "cards", frame: "thin", dateStyle: "dots",
  }),
  t("santorini", "Santorini", {
    bg: "#ffffff", bg2: "#dceaf7", text: "#0f3d75", accent: "#2b6cb0",
    nameFont: "playfair", bodyFont: "montserrat", digits: "cards", ornament: "waves", frame: "rounded",
  }),
  t("amalfi", "Amalfi Lemon", {
    bg: "#fffbea", bg2: "#fff1b8", text: "#2d4a1f", accent: "#d9a900",
    nameFont: "dancing", bodyFont: "nunito", digits: "circles", ornament: "leaves", frame: "dashed",
  }, { tag: "hot" }),
  t("mono", "Mono", {
    bg: "#ffffff", text: "#000000", accent: "#000000",
    nameFont: "syne", bodyFont: "space", layout: "editorial", uppercase: true, digits: "line",
  }),
  t("kraft", "Kraft Paper", {
    bg: "#d9c4a3", bg2: "#cdb48c", text: "#3e2c1c", accent: "#7a4e2d",
    nameFont: "caveat", bodyFont: "josefin", digits: "plain", ornament: "hearts", frame: "dashed",
  }),
  t("rosegold", "Rose Gold", {
    bg: "#f6e7e4", bg2: "#ead0c8", text: "#6e4b47", accent: "#b76e79",
    nameFont: "greatvibes", bodyFont: "cormorant", digits: "glass", ornament: "sparkle", frame: "thin",
  }),
  t("sakura", "Cherry Blossom", {
    bg: "#fff4f6", bg2: "#ffe0e7", text: "#6d2c3c", accent: "#e58aa3",
    nameFont: "parisienne", bodyFont: "nunito", layout: "top", digits: "circles", ornament: "flowers",
  }, { tag: "photo" }),
  t("starry", "Starry Night", {
    bg: "#050b1f", bg2: "#1b2a5c", text: "#e8ecff", accent: "#9fb4ff",
    nameFont: "instrument", bodyFont: "josefin", digits: "glass", ornament: "stars", nameScale: 1.1,
  }),
  t("autumn", "Autumn", {
    bg: "#f3e2c7", bg2: "#e0b98a", text: "#5a2e14", accent: "#b5541c",
    nameFont: "dmserif", bodyFont: "josefin", digits: "cards", ornament: "leaves", frame: "inset",
  }),
  t("beach", "Beach Day", {
    bg: "#fdf6e7", bg2: "#bfe6ea", text: "#1f4e5a", accent: "#e98a5e",
    nameFont: "caveat", bodyFont: "nunito", layout: "polaroid", digits: "plain", ornament: "waves",
  }, { tag: "photo" }),
  t("bauhaus", "Bauhaus", {
    bg: "#f1ece1", text: "#1d1d1b", accent: "#d6402f",
    nameFont: "bebas", bodyFont: "space", layout: "editorial", uppercase: true, digits: "outline", frame: "thin", nameScale: 1.2,
  }),
  t("film", "Moody Film", {
    bg: "#1d1a1a", bg2: "#3a2f2b", text: "#f4ece4", accent: "#c9a27e",
    nameFont: "bodoni", bodyFont: "josefin", digits: "line", overlay: 0.5, dateStyle: "dots",
  }, { tag: "photo" }),
  t("sage-minimal", "Sage Minimal", {
    bg: "#e8ebe3", text: "#3b4636", accent: "#3b4636",
    nameFont: "instrument", bodyFont: "josefin", digits: "line", frame: "corners", nameScale: 1.05,
  }),
  t("std-modern", "Save the Date Modern", {
    bg: "#111111", bg2: "#262626", text: "#ffffff", accent: "#e8c39e",
    nameFont: "bebas", bodyFont: "space", layout: "editorial", uppercase: true, digits: "days", nameScale: 1.15, dateStyle: "dots",
  }, { kind: "save-the-date" }),
  t("std-floral", "Save the Date Floral", {
    bg: "#fbf6f2", bg2: "#f3e1dc", text: "#5c3a3a", accent: "#c48b8b",
    nameFont: "pinyon", bodyFont: "cormorant", digits: "days", ornament: "flowers", frame: "corners",
  }, { kind: "save-the-date" }),
  t("std-photo", "Save the Date Photo", {
    bg: "#f6f1ea", text: "#3a3226", accent: "#a8854a",
    nameFont: "greatvibes", bodyFont: "cinzel", layout: "arch", digits: "days",
  }, { kind: "save-the-date", tag: "photo" }),
  t("petals", "Falling Petals", {
    bg: "#fff6f3", bg2: "#fde3dc", text: "#7b3f3f", accent: "#e7a0a0",
    nameFont: "parisienne", bodyFont: "lora", digits: "circles", ornament: "petals",
  }, { tag: "new" }),
  t("polka", "Polka Dots", {
    bg: "#fff8ef", text: "#2b2b2b", accent: "#e96f5c",
    nameFont: "abril", bodyFont: "nunito", digits: "cards", ornament: "dots", frame: "rounded", nameScale: 0.95,
  }, { tag: "new" }),
  t("ocean", "Deep Ocean", {
    bg: "#062c43", bg2: "#0f5270", text: "#e6f4f1", accent: "#7fd1c7",
    nameFont: "dmserif", bodyFont: "josefin", digits: "glass", ornament: "waves",
  }),
  t("sunflower", "Sunflower", {
    bg: "#fff5d6", bg2: "#ffe08a", text: "#4a3410", accent: "#c98a00",
    nameFont: "dancing", bodyFont: "josefin", digits: "circles", ornament: "flowers", frame: "corners",
  }),
  t("nordic", "Nordic", {
    bg: "#f5f3ef", text: "#2e3a46", accent: "#8a9bab",
    nameFont: "josefin", bodyFont: "josefin", uppercase: true, digits: "line", frame: "thin", nameScale: 0.9,
  }),
  t("plum", "Plum Velvet", {
    bg: "#2a1633", bg2: "#4b2a5c", text: "#f5e6ff", accent: "#d6a8ff",
    nameFont: "pinyon", bodyFont: "marcellus", digits: "outline", ornament: "sparkle", frame: "rounded",
  }),
  t("vintage", "Vintage Letter", {
    bg: "#efe6d2", bg2: "#e2d3b0", text: "#4b3a26", accent: "#8c5a3c",
    nameFont: "ebgaramond", bodyFont: "ebgaramond", digits: "plain", frame: "double", ornament: "rings",
  }),
  t("peach", "Peach Fuzz", {
    bg: "#ffe5d4", bg2: "#ffcfb3", text: "#6a3b2c", accent: "#f08a5d",
    nameFont: "fraunces", bodyFont: "nunito", digits: "glass", ornament: "confetti",
  }),
  t("mint", "Fresh Mint", {
    bg: "#effaf5", bg2: "#d3f1e4", text: "#1f5240", accent: "#3fae86",
    nameFont: "playfair", bodyFont: "montserrat", layout: "circle", digits: "cards", ornament: "leaves",
  }, { tag: "photo" }),
  t("black-tie", "Black Tie", {
    bg: "#0a0a0a", bg2: "#1a1a1a", text: "#f2e3c1", accent: "#c9a253",
    nameFont: "cinzel", bodyFont: "cormorant", uppercase: true, digits: "outline", frame: "double", nameScale: 0.85,
  }),
  t("cottage", "Cottagecore", {
    bg: "#f7f1e6", bg2: "#ece0cc", text: "#4f4030", accent: "#9c7b5a",
    nameFont: "caveat", bodyFont: "lora", digits: "plain", ornament: "flowers", frame: "dashed",
  }),
  t("vogue", "Vogue", {
    bg: "#ffffff", text: "#111111", accent: "#e10600",
    nameFont: "bodoni", bodyFont: "space", layout: "editorial", uppercase: true, digits: "days", nameScale: 1.2,
  }, { tag: "hot" }),
  t("pop", "Pop Art", {
    bg: "#ffe600", text: "#111111", accent: "#ff2e88",
    nameFont: "syne", bodyFont: "space", digits: "outline", ornament: "dots", uppercase: true, frame: "thin", nameScale: 0.85,
  }),
  t("dusty-blue", "Dusty Blue", {
    bg: "#e6edf3", bg2: "#cdd9e5", text: "#2f4a63", accent: "#7c98b3",
    nameFont: "greatvibes", bodyFont: "cormorant", digits: "plain", ornament: "leaves", frame: "inset",
  }),
  t("full-photo", "Full Photo", {
    bg: "#111111", text: "#ffffff", accent: "#ffffff",
    nameFont: "playfair", bodyFont: "josefin", digits: "glass", overlay: 0.45,
  }, { tag: "photo" }),
  t("cover", "Cover Story", {
    bg: "#000000", text: "#ffffff", accent: "#ffd166",
    nameFont: "bebas", bodyFont: "space", layout: "editorial", uppercase: true, digits: "line", overlay: 0.4, nameScale: 1.15,
  }, { tag: "photo" }),
  t("lilac-arch", "Lilac Arch", {
    bg: "#f3eef8", text: "#4d3b6b", accent: "#9a83c4",
    nameFont: "parisienne", bodyFont: "josefin", layout: "arch", digits: "plain", ornament: "petals",
  }, { tag: "photo" }),
  t("snowy", "Snowy", {
    bg: "#f7fafc", bg2: "#e2ebf3", text: "#34495e", accent: "#9bb5cc",
    nameFont: "instrument", bodyFont: "josefin", digits: "cards", ornament: "sparkle", frame: "rounded", nameScale: 1.05,
  }),
  t("std-retro", "Save the Date Retro", {
    bg: "#f6c453", bg2: "#ef8d32", text: "#4a2511", accent: "#b23a1b",
    nameFont: "abril", bodyFont: "josefin", digits: "days", ornament: "waves", nameScale: 0.95,
  }, { kind: "save-the-date" }),
  t("std-night", "Save the Date Night", {
    bg: "#0f1a2e", bg2: "#22365a", text: "#f4ead2", accent: "#d4af6a",
    nameFont: "greatvibes", bodyFont: "cinzel", digits: "days", ornament: "stars", frame: "deco",
  }, { kind: "save-the-date" }),
  t("std-polaroid", "Save the Date Polaroid", {
    bg: "#fdf8f3", text: "#2d2a26", accent: "#c2452d",
    nameFont: "caveat", bodyFont: "josefin", layout: "polaroid", digits: "days", ornament: "hearts",
  }, { kind: "save-the-date", tag: "photo" }),
  t("std-minimal", "Save the Date Minimal", {
    bg: "#ffffff", text: "#1c1c1c", accent: "#1c1c1c",
    nameFont: "instrument", bodyFont: "josefin", digits: "days", frame: "thin", nameScale: 1.05,
  }, { kind: "save-the-date" }),
  t("coral-reef", "Coral Reef", {
    bg: "#fff1ec", bg2: "#ffd3c4", text: "#5b2a1e", accent: "#ff6f59", nameFont: "dmserif", bodyFont: "nunito", digits: "cards", frame: "rounded", ornament: "waves",
  }),
  t("matcha", "Matcha", {
    bg: "#eef3e2", bg2: "#d8e4c0", text: "#3e4f2a", accent: "#86a35a", nameFont: "fraunces", bodyFont: "josefin", digits: "plain", frame: "thin", ornament: "leaves",
  }),
  t("espresso", "Espresso", {
    bg: "#2b1d16", bg2: "#4a3326", text: "#f3e7d9", accent: "#c89f73", nameFont: "bodoni", bodyFont: "josefin", layout: "editorial", digits: "line", uppercase: true,
  }),
  t("marble", "Marble", {
    bg: "#f7f7f5", bg2: "#e9e9e6", text: "#2f2f2f", accent: "#9e8a6d", nameFont: "cinzel", bodyFont: "cormorant", digits: "outline", frame: "double", uppercase: true, nameScale: 0.85,
  }),
  t("blush-arch", "Blush Arch", {
    bg: "#fbeeee", text: "#6e3b46", accent: "#d48a98", nameFont: "pinyon", bodyFont: "josefin", layout: "arch", digits: "plain", ornament: "flowers",
  }, { tag: "photo" }),
  t("midnight-photo", "Midnight Photo", {
    bg: "#0b1020", text: "#f5efe0", accent: "#d9b46a", nameFont: "greatvibes", bodyFont: "cinzel", digits: "glass", frame: "deco", ornament: "stars", overlay: 0.55,
  }, { tag: "photo" }),
  t("golden-arch", "Golden Arch", {
    bg: "#f8f1e5", bg2: "#ecdcc0", text: "#5b4632", accent: "#b8924a", nameFont: "cormorant", bodyFont: "cinzel", layout: "arch", digits: "outline", ornament: "rings",
  }, { tag: "photo" }),
  t("desert-rose", "Desert Rose", {
    bg: "#f2dccb", bg2: "#e2b59b", text: "#5a2f24", accent: "#b4634d", nameFont: "fraunces", bodyFont: "josefin", digits: "circles", frame: "arch", nameScale: 0.95,
  }),
  t("sea-glass", "Sea Glass", {
    bg: "#e7f4f2", bg2: "#c7e6e1", text: "#24524c", accent: "#5fa79c", nameFont: "instrument", bodyFont: "josefin", digits: "glass", frame: "rounded", ornament: "waves", nameScale: 1.05,
  }),
  t("aurora", "Aurora", {
    bg: "#0d1b2a", bg2: "#1b4d5c", text: "#e7fff6", accent: "#7cf2c5", nameFont: "syne", bodyFont: "space", digits: "glass", ornament: "sparkle", uppercase: true, nameScale: 0.8,
  }, { tag: "new" }),
  t("cotton-candy", "Cotton Candy", {
    bg: "#ffe3f1", bg2: "#d9f1ff", text: "#5a3d6b", accent: "#ff7eb6", nameFont: "dancing", bodyFont: "nunito", digits: "circles", frame: "rounded", ornament: "confetti",
  }),
  t("pink-lemonade", "Pink Lemonade", {
    bg: "#fff7d1", bg2: "#ffd6e0", text: "#5c3a2e", accent: "#f07c97", nameFont: "caveat", bodyFont: "nunito", digits: "cards", frame: "dashed", ornament: "dots",
  }),
  t("garden-party", "Garden Party", {
    bg: "#f3f8ee", bg2: "#e0eed2", text: "#335233", accent: "#e58f9e", nameFont: "parisienne", bodyFont: "lora", digits: "plain", frame: "corners", ornament: "flowers",
  }),
  t("royal-blue", "Royal Blue", {
    bg: "#0f2a5f", bg2: "#1d4590", text: "#f4f1ea", accent: "#e2c27a", nameFont: "cinzel", bodyFont: "cormorant", digits: "outline", frame: "deco", uppercase: true, nameScale: 0.85,
  }),
  t("ivory-lace", "Ivory Lace", {
    bg: "#fffdf7", bg2: "#f5efe3", text: "#4a4033", accent: "#b9a17a", nameFont: "greatvibes", bodyFont: "ebgaramond", digits: "plain", frame: "inset", ornament: "flowers",
  }),
  t("typewriter", "Typewriter", {
    bg: "#f4f1ea", text: "#222222", accent: "#8b0000", nameFont: "space", bodyFont: "space", layout: "editorial", digits: "line", frame: "thin", uppercase: true, nameScale: 0.9,
  }),
  t("swiss", "Swiss Grid", {
    bg: "#ffffff", text: "#111111", accent: "#ff3b30", nameFont: "syne", bodyFont: "space", layout: "editorial", digits: "outline", uppercase: true, nameScale: 1.05,
  }),
  t("forest-moss", "Forest Moss", {
    bg: "#1f3b2c", bg2: "#335a43", text: "#f1ead8", accent: "#d8b878", nameFont: "cormorant", bodyFont: "marcellus", digits: "plain", frame: "inset", ornament: "leaves",
  }),
  t("dune", "Dune", {
    bg: "#2a1f17", text: "#fff6ea", accent: "#f0c590", nameFont: "josefin", bodyFont: "josefin", layout: "editorial", digits: "line", uppercase: true, overlay: 0.45,
  }, { tag: "photo" }),
  t("instant-film", "Instant Film", {
    bg: "#e9e4da", bg2: "#d8d1c3", text: "#2b2b2b", accent: "#ff6b4a", nameFont: "caveat", bodyFont: "space", layout: "polaroid", digits: "cards", ornament: "confetti",
  }, { tag: "photo" }),
  t("golden-circle", "Golden Circle", {
    bg: "#fbf7ef", text: "#3a3226", accent: "#c2a060", nameFont: "greatvibes", bodyFont: "cinzel", layout: "circle", digits: "outline", frame: "thin", ornament: "sparkle",
  }, { tag: "photo" }),
  t("photo-minimal", "Photo Minimal", {
    bg: "#ffffff", text: "#1c1c1c", accent: "#1c1c1c", nameFont: "instrument", bodyFont: "josefin", layout: "top", digits: "line",
  }, { tag: "photo" }),
  t("night-story", "Night Story", {
    bg: "#121212", text: "#f5f5f5", accent: "#e8c39e", nameFont: "bodoni", bodyFont: "josefin", layout: "top", digits: "plain", uppercase: true,
  }, { tag: "photo" }),
  t("heather", "Heather", {
    bg: "#ece6ef", bg2: "#d9cfe0", text: "#4a3a55", accent: "#9b7fae", nameFont: "lora", bodyFont: "josefin", digits: "cards", frame: "thin", ornament: "petals",
  }),
  t("apricot", "Apricot", {
    bg: "#fff0e0", bg2: "#ffd9b3", text: "#6b3e1f", accent: "#e8873a", nameFont: "abril", bodyFont: "josefin", digits: "circles", ornament: "waves", nameScale: 0.95,
  }),
  t("blue-sky", "Blue Sky", {
    bg: "#eaf6ff", bg2: "#c8e6ff", text: "#1d3f66", accent: "#4f9be8", nameFont: "dmserif", bodyFont: "nunito", digits: "glass", ornament: "hearts",
  }),
  t("party-time", "Party Time", {
    bg: "#1a1a2e", bg2: "#2d2d5a", text: "#ffffff", accent: "#ffcc00", nameFont: "bebas", bodyFont: "space", digits: "outline", ornament: "confetti", uppercase: true,
  }, { tag: "hot" }),
  t("bordeaux-arch", "Bordeaux Arch", {
    bg: "#3b0d1c", text: "#f7e6da", accent: "#d9a86c", nameFont: "parisienne", bodyFont: "cinzel", layout: "arch", digits: "outline", ornament: "sparkle",
  }, { tag: "photo" }),
  t("olive-grove", "Olive Grove", {
    bg: "#eeeadb", bg2: "#ddd5b8", text: "#46492c", accent: "#8a8f4a", nameFont: "ebgaramond", bodyFont: "marcellus", digits: "plain", frame: "double", ornament: "leaves",
  }),
  t("lavender-noir", "Lavender Noir", {
    bg: "#1c1626", bg2: "#2e2440", text: "#efe6ff", accent: "#b79cff", nameFont: "pinyon", bodyFont: "josefin", digits: "outline", frame: "rounded", ornament: "flowers",
  }),
  t("sunset", "Sunset", {
    bg: "#ffcf9f", bg2: "#ff7aa2", text: "#4a1c3a", accent: "#ffffff", nameFont: "syne", bodyFont: "space", digits: "glass", ornament: "sparkle", uppercase: true, nameScale: 0.85,
  }),
  t("ink-paper", "Ink & Paper", {
    bg: "#fbfaf6", text: "#1a1a1a", accent: "#1a1a1a", nameFont: "abril", bodyFont: "ebgaramond", digits: "plain", frame: "double", nameScale: 0.95,
  }),
  t("std-sage", "Save the Date Sage", {
    bg: "#e9ece4", text: "#34402c", accent: "#8a9a74", nameFont: "cormorant", bodyFont: "marcellus", layout: "arch", digits: "days", ornament: "leaves",
  }, { kind: "save-the-date", tag: "photo" }),
  t("std-blush", "Save the Date Blush", {
    bg: "#fcefed", bg2: "#f5d3d0", text: "#7a3b45", accent: "#c98b8f", nameFont: "parisienne", bodyFont: "lora", digits: "days", frame: "rounded", ornament: "flowers",
  }, { kind: "save-the-date" }),
  t("std-editorial", "Save the Date Editorial", {
    bg: "#f2efe9", text: "#111111", accent: "#c2452d", nameFont: "bodoni", bodyFont: "space", layout: "editorial", digits: "days", uppercase: true, nameScale: 1.1, dateStyle: "dots",
  }, { kind: "save-the-date" }),
  t("std-gold", "Save the Date Gold", {
    bg: "#0a0a0a", bg2: "#1a1a1a", text: "#f2e3c1", accent: "#c9a253", nameFont: "greatvibes", bodyFont: "cinzel", digits: "days", frame: "deco", ornament: "sparkle",
  }, { kind: "save-the-date" }),
  t("std-full-photo", "Save the Date Full Photo", {
    bg: "#111111", text: "#ffffff", accent: "#ffffff", nameFont: "playfair", bodyFont: "josefin", digits: "days", frame: "thin", overlay: 0.45,
  }, { kind: "save-the-date", tag: "photo" }),
  t("std-pastel", "Save the Date Pastel", {
    bg: "#fde2f3", bg2: "#c9e4ff", text: "#4b3f72", accent: "#8b6fd1", nameFont: "dmserif", bodyFont: "nunito", digits: "days", ornament: "sparkle",
  }, { kind: "save-the-date" }),
];

/**
 * Vlastné šablóny z adminu (DB). Klient ich zaregistruje z katalógu,
 * server pred validáciou údajov — `templateById` potom pozná aj ich.
 */
const customTemplates = new Map<string, Template>();

export function registerTemplates(list: Template[], replace = false): void {
  if (replace) customTemplates.clear();
  for (const t of list) customTemplates.set(t.id, t);
}

export function templateById(id: string): Template | undefined {
  return TEMPLATES.find((x) => x.id === id) ?? customTemplates.get(id);
}

/** Rýchle palety (pozadie, prechod, text, akcent). */
export const PALETTES: [string, string | null, string, string][] = [
  ["#fafaf7", null, "#1c1c1c", "#b08d57"],
  ["#eef1e8", "#dde5d1", "#3d4a33", "#7d8f69"],
  ["#fcefed", "#f5d3d0", "#7a3b45", "#c98b8f"],
  ["#0f1a2e", "#22365a", "#f4ead2", "#d4af6a"],
  ["#f3e3d3", "#ead0b8", "#6b3420", "#c0623a"],
  ["#efe9f7", "#ddd1f0", "#4d3b6b", "#9a83c4"],
  ["#eaf2f8", "#c6d8ea", "#24405e", "#7aa5c9"],
  ["#0b0b0b", "#1c1c1c", "#f5f5f5", "#bfa37a"],
  ["#fde2f3", "#c9e4ff", "#4b3f72", "#8b6fd1"],
  ["#f6c453", "#ef8d32", "#4a2511", "#b23a1b"],
  ["#14002b", "#3a0066", "#ffe8fb", "#ff4fd8"],
  ["#1f3b2c", "#335a43", "#f1ead8", "#d8b878"],
  ["#4a0f1f", "#6e1a2f", "#f8e9dc", "#d9a86c"],
  ["#0e3b2e", "#155443", "#f3ead3", "#d4b26a"],
  ["#f6e7e4", "#ead0c8", "#6e4b47", "#b76e79"],
  ["#fffbea", "#fff1b8", "#2d4a1f", "#d9a900"],
  ["#ffffff", "#dceaf7", "#0f3d75", "#2b6cb0"],
  ["#f7e1cf", "#e9b9a0", "#5a3122", "#b5654a"],
  ["#050b1f", "#1b2a5c", "#e8ecff", "#9fb4ff"],
  ["#d9c4a3", "#cdb48c", "#3e2c1c", "#7a4e2d"],
  ["#062c43", "#0f5270", "#e6f4f1", "#7fd1c7"],
  ["#2a1633", "#4b2a5c", "#f5e6ff", "#d6a8ff"],
  ["#ffe5d4", "#ffcfb3", "#6a3b2c", "#f08a5d"],
  ["#e6edf3", "#cdd9e5", "#2f4a63", "#7c98b3"],
  ["#ffe600", null, "#111111", "#ff2e88"],
  ["#0a0a0a", "#1a1a1a", "#f2e3c1", "#c9a253"],
];

export type TemplateFilter = "all" | "photo" | "std" | "dark" | "light";

/** Do ktorých filtrov v galérii šablóna patrí. */
export function templateMatches(tpl: Template, filter: TemplateFilter): boolean {
  switch (filter) {
    case "photo":
      return tpl.tag === "photo" || WINDOW_LAYOUTS.includes(tpl.style.layout);
    case "std":
      return tpl.kind === "save-the-date";
    case "dark":
      return isDark(tpl.style.bg);
    case "light":
      return !isDark(tpl.style.bg);
    default:
      return true;
  }
}

/* ------------------------------------------------------------------ */
/* Pomocné funkcie                                                     */
/* ------------------------------------------------------------------ */

/** Dátum o `days` dní (pre ukážky a predvolený dátum). */
export function isoInDays(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function defaultData(lang: Lang, timeZone = "Europe/Bratislava", templateId = "botanical"): CountdownData {
  const tpl = templateById(templateId) ?? TEMPLATES[0];
  return {
    kind: tpl.kind ?? "countdown",
    lang,
    name1: "",
    name2: "",
    joiner: "&",
    date: "",
    time: "",
    timeZone,
    place: "",
    message: "",
    template: tpl.id,
    style: { ...tpl.style },
    image: null,
  };
}

function tzOffsetMs(ts: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(ts);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")) - ts;
}

/** Miestny dátum a čas v pásme `timeZone` → okamih v UTC. */
export function eventInstant(date: string, time: string, timeZone: string): Date {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = (time || "00:00").split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let ts = guess - tzOffsetMs(guess, timeZone);
  const second = tzOffsetMs(ts, timeZone);
  ts = guess - second;
  return new Date(ts);
}

/** Dnešný dátum (`YYYY-MM-DD`) v pásme svadby. */
export function todayIn(timeZone: string, now = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function initials(data: Pick<CountdownData, "name1" | "name2">): string {
  const a = data.name1.trim().charAt(0).toUpperCase();
  const b = data.name2.trim().charAt(0).toUpperCase();
  return [a, b].filter(Boolean).join(" & ");
}

export function namesText(data: Pick<CountdownData, "name1" | "name2" | "joiner">): string {
  const a = data.name1.trim();
  const b = data.name2.trim();
  return a && b ? `${a} ${data.joiner.trim() || "&"} ${b}` : a || b;
}

/** `#rrggbb` → `rgba(r,g,b,a)` (pre Satori, ktoré nevie color-mix). */
export function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Je farba tmavá? (na voľbu kontrastných prvkov) */
export function isDark(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

/** Odkaz z mien: „Ema & Adam“ → `ema-adam`. */
export function suggestSlug(data: Pick<CountdownData, "name1" | "name2">): string {
  return `${data.name1} ${data.name2}`
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_PREFIX_MAX)
    .replace(/-+$/, "");
}

export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Max. dĺžka začiatku odkazu — server za neho vždy pridá `-` a 6 náhodných znakov. */
export const SLUG_PREFIX_MAX = 33;

/** Fotka musí byť z nášho Blob úložiska (cesta `odpocet/`). */
export function isAllowedImage(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname.endsWith(".public.blob.vercel-storage.com") && u.pathname.startsWith("/odpocet/");
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Validácia (server)                                                  */
/* ------------------------------------------------------------------ */

const HEX = /^#[0-9a-f]{6}$/i;

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "";
}

function pick<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

function color(v: unknown, fallback: string): string {
  return typeof v === "string" && HEX.test(v) ? v.toLowerCase() : fallback;
}

function num(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 100) / 100)) : fallback;
}

function validTimeZone(tz: unknown): string {
  if (typeof tz !== "string" || tz.length > 64) return "Europe/Bratislava";
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return "Europe/Bratislava";
  }
}

export type ParseError = "names" | "date" | "invalid";

/** Očistí údaje z klienta. Neznáme hodnoty nahradí predvolenými. */
export function parseData(input: unknown): { ok: true; data: CountdownData } | { ok: false; error: ParseError } {
  if (!input || typeof input !== "object") return { ok: false, error: "invalid" };
  const o = input as Record<string, unknown>;
  const name1 = str(o.name1, LIMITS.name);
  const name2 = str(o.name2, LIMITS.name);
  if (!name1 && !name2) return { ok: false, error: "names" };

  const date = typeof o.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.date) ? o.date : "";
  const year = Number(date.slice(0, 4));
  if (!date || Number.isNaN(Date.parse(date)) || year < 1950 || year > 2100) return { ok: false, error: "date" };
  const time = typeof o.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(o.time) ? o.time : "";

  const image = typeof o.image === "string" && isAllowedImage(o.image) ? o.image : null;

  return {
    ok: true,
    data: {
      kind: pick(o.kind, KINDS, "countdown"),
      lang: isLang(o.lang) ? o.lang : "sk",
      name1,
      name2,
      joiner: str(o.joiner, LIMITS.joiner) || "&",
      date,
      time,
      timeZone: validTimeZone(o.timeZone),
      place: str(o.place, LIMITS.place),
      message: str(o.message, LIMITS.message),
      template: templateById(String(o.template)) ? String(o.template) : "custom",
      image,
      style: sanitizeStyle(o.style),
    },
  };
}

/** Očistí štýl (z klienta, z AI, z DB). Neznáme hodnoty nahradí predvolenými. */
export function sanitizeStyle(input: unknown): Style {
  const s = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const fontIds = FONTS.map((f) => f.id);
  return {
    layout: pick(s.layout, LAYOUTS, base.layout),
    digits: pick(s.digits, DIGITS, base.digits),
    frame: pick(s.frame, FRAMES, base.frame),
    ornament: pick(s.ornament, ORNAMENTS, base.ornament),
    bg: color(s.bg, base.bg),
    bg2: s.bg2 == null ? null : color(s.bg2, base.bg),
    text: color(s.text, base.text),
    accent: color(s.accent, base.accent),
    nameFont: pick(s.nameFont, fontIds, base.nameFont),
    bodyFont: pick(s.bodyFont, fontIds, base.bodyFont),
    nameScale: num(s.nameScale, 0.6, 1.6, 1),
    textScale: num(s.textScale, 0.8, 1.3, 1),
    uppercase: s.uppercase === true,
    dateStyle: pick(s.dateStyle, DATE_STYLES, "long"),
    showSeconds: s.showSeconds !== false,
    overlay: num(s.overlay, 0, 0.9, 0.35),
    focusY: num(s.focusY, 0, 100, 50),
  };
}
