import { FONTS, isAllowedImage, type CountdownData } from "./designs";

/**
 * Vlastné Save the Date / odpočet ako stránka z malých blokov. Bloky sú
 * špeciálne na tento účel (mená, dátum, miesto, odpočítavanie, monogram…)
 * a mená / dátum / miesto berú zo základných údajov, takže sa nikdy nerozídu.
 */

/* ---------- vzhľad ---------- */

export type StoryTheme = {
  bg: string;
  bg2: string | null;
  text: string;
  accent: string;
  /** Písma: nadpisy, text, ozdobné (script). */
  heading: string;
  body: string;
  script: string;
  align: "center" | "left";
  /** Obsah na „papieri“ (karte) nad pozadím. */
  card: boolean;
  /** Rám okolo obsahu. */
  frame: "none" | "line" | "double" | "arch";
  /** Ďalšie farby, ktoré si môžu vybrať jednotlivé texty (Farba 1–3). */
  colors: [string, string, string];
};

export type FontRole = "heading" | "body" | "script";
/** Farba textu — vždy jedna z farieb štýlu (aj Farba 1–3), takže sa mení spolu so štýlom. */
export type ColorRole = "text" | "accent" | "muted" | "c1" | "c2" | "c3";

/** Spoločný vzhľad textových blokov. */
export type TextLook = { font: FontRole; size: number; color: ColorRole; upper: boolean; italic: boolean };

/* ---------- bloky ---------- */

type Base = { id: string };

export type LabelBlock = Base & { type: "label"; text: string; look: TextLook };
export type NamesBlock = Base & { type: "names"; layout: "inline" | "stacked"; look: TextLook };
export type DateBlock = Base & { type: "date"; format: "long" | "dots" | "numeric" | "big"; weekday: boolean; time: boolean; look: TextLook };
export type PlaceBlock = Base & { type: "place"; map: boolean; look: TextLook };
export type CountdownBlock = Base & { type: "countdown"; style: "cards" | "minimal" | "outline"; units: "full" | "days"; label: string };
export type PhotoBlock = Base & {
  type: "photo";
  url: string;
  shape: "rect" | "rounded" | "arch" | "circle" | "polaroid";
  aspect: number;
  width: "full" | "wide" | "narrow";
  caption: string;
  focusY: number;
};
export type MonogramBlock = Base & { type: "monogram"; frame: "circle" | "arch" | "none"; look: TextLook };
export type TextBlock = Base & { type: "text"; text: string; look: TextLook };
export type QuoteBlock = Base & { type: "quote"; text: string; author: string; look: TextLook };
export type DividerBlock = Base & { type: "divider"; style: "line" | "dots" | "heart" | "leaf" | "diamond" | "stars" };
export type ButtonBlock = Base & { type: "button"; label: string; url: string; variant: "solid" | "outline" };
export type CalendarBlock = Base & { type: "calendar"; label: string; variant: "solid" | "outline" };
export type SpacerBlock = Base & { type: "spacer"; size: number };

export type StoryBlock =
  | LabelBlock
  | NamesBlock
  | DateBlock
  | PlaceBlock
  | CountdownBlock
  | PhotoBlock
  | MonogramBlock
  | TextBlock
  | QuoteBlock
  | DividerBlock
  | ButtonBlock
  | CalendarBlock
  | SpacerBlock;

export type StoryBlockType = StoryBlock["type"];

export type StoryDoc = { theme: StoryTheme; blocks: StoryBlock[] };

export const MAX_BLOCKS = 40;

export const BLOCK_INFO: Record<StoryBlockType, { label: string; icon: string; hint: string }> = {
  label: { label: "Nápis", icon: "🏷", hint: "Krátky nápis, napr. Save the Date" },
  names: { label: "Mená", icon: "💑", hint: "Vaše mená zo základných údajov" },
  date: { label: "Dátum", icon: "📅", hint: "Dátum svadby v rôznych podobách" },
  place: { label: "Miesto", icon: "📍", hint: "Miesto s odkazom na mapu" },
  countdown: { label: "Odpočítavanie", icon: "⏳", hint: "Dni, hodiny, minúty do svadby" },
  photo: { label: "Fotka", icon: "📷", hint: "Vaša fotka v ráme" },
  monogram: { label: "Monogram", icon: "Ⓜ", hint: "Iniciály vašich mien" },
  text: { label: "Text", icon: "✍️", hint: "Odsek vlastného textu" },
  quote: { label: "Citát", icon: "❝", hint: "Citát alebo veršík" },
  divider: { label: "Ozdoba", icon: "✦", hint: "Oddeľovač medzi blokmi" },
  button: { label: "Tlačidlo", icon: "🔗", hint: "Odkaz, napr. na svadobný web" },
  calendar: { label: "Do kalendára", icon: "🗓", hint: "Pridať svadbu do kalendára" },
  spacer: { label: "Medzera", icon: "↕", hint: "Prázdne miesto" },
};

export const BLOCK_ORDER: StoryBlockType[] = ["label", "names", "date", "place", "countdown", "photo", "monogram", "text", "quote", "divider", "button", "calendar", "spacer"];

/* ---------- predvoľby vzhľadu ---------- */

const LIGHT_EXTRA: [string, string, string] = ["#b4975a", "#7f9472", "#c08484"];
const DARK_EXTRA: [string, string, string] = ["#e6c77d", "#a9c3a0", "#e3a9a9"];

const theme = (t: Partial<StoryTheme>): StoryTheme => ({
  colors: LIGHT_EXTRA,
  bg: "#fbf7f1",
  bg2: null,
  text: "#3a3226",
  accent: "#a8854a",
  heading: "cormorant",
  body: "cormorant",
  script: "greatvibes",
  align: "center",
  card: false,
  frame: "none",
  ...t,
});

export const STORY_THEMES: { id: string; label: string; theme: StoryTheme }[] = [
  { id: "champagne", label: "Šampanské", theme: theme({ bg: "#fbf7f1", bg2: "#efe4d3", accent: "#a8854a", frame: "line" }) },
  { id: "sage", label: "Šalvia", theme: theme({ bg: "#eef2ea", bg2: "#dfe7d9", text: "#36443a", accent: "#7c9a7e", heading: "playfair", body: "lora", script: "parisienne" }) },
  { id: "blush", label: "Pudrová", theme: theme({ bg: "#fbf1f1", bg2: "#f3dcdf", text: "#5a3a42", accent: "#c27d8e", script: "pinyon", card: true }) },
  { id: "midnight", label: "Polnoc", theme: theme({ bg: "#121a2f", bg2: "#1d2846", text: "#f3ead8", accent: "#d4b26a", heading: "cinzel", body: "cormorant", frame: "double", colors: DARK_EXTRA }) },
  { id: "terracotta", label: "Terakota", theme: theme({ bg: "#f6e9df", bg2: "#ecd2c0", text: "#4b2e22", accent: "#c0714f", heading: "fraunces", body: "lora", script: "dancing", frame: "arch" }) },
  { id: "minimal", label: "Minimal", theme: theme({ bg: "#ffffff", text: "#111111", accent: "#111111", heading: "bodoni", body: "montserrat", script: "instrument", align: "left" }) },
  { id: "lavender", label: "Levanduľa", theme: theme({ bg: "#f3f0fa", bg2: "#e2dbf3", text: "#3b335a", accent: "#8b7fb8", heading: "marcellus", body: "nunito", script: "greatvibes", card: true }) },
  { id: "olive", label: "Olivová", theme: theme({ bg: "#4a4f36", bg2: "#363a26", text: "#f4efe0", accent: "#d9c58f", heading: "dmserif", body: "josefin", script: "parisienne", colors: DARK_EXTRA }) },
];

/* ---------- nové bloky a úvodný obsah ---------- */

export function newBlockId(): string {
  return Math.random().toString(36).slice(2, 10);
}

const look = (l: Partial<TextLook>): TextLook => ({ font: "body", size: 1, color: "text", upper: false, italic: false, ...l });

export function newBlock(type: StoryBlockType): StoryBlock {
  const id = newBlockId();
  switch (type) {
    case "label":
      return { id, type, text: "Save the Date", look: look({ size: 0.8, color: "accent", upper: true }) };
    case "names":
      return { id, type, layout: "inline", look: look({ font: "script", size: 1, color: "text" }) };
    case "date":
      return { id, type, format: "long", weekday: false, time: false, look: look({ font: "heading", size: 1, upper: true }) };
    case "place":
      return { id, type, map: true, look: look({ size: 1, color: "muted", italic: true }) };
    case "countdown":
      return { id, type, style: "cards", units: "full", label: "" };
    case "photo":
      return { id, type, url: "", shape: "arch", aspect: 1.25, width: "wide", caption: "", focusY: 50 };
    case "monogram":
      return { id, type, frame: "circle", look: look({ font: "heading", size: 1, color: "accent" }) };
    case "text":
      return { id, type, text: "Rezervujte si tento deň — tešíme sa na vás!", look: look({ size: 1 }) };
    case "quote":
      return { id, type, text: "Láska je trpezlivá, láska je dobrotivá.", author: "1 Kor 13", look: look({ font: "heading", size: 1, italic: true }) };
    case "divider":
      return { id, type, style: "diamond" };
    case "button":
      return { id, type, label: "Svadobný web", url: "https://", variant: "outline" };
    case "calendar":
      return { id, type, label: "Pridať do kalendára", variant: "solid" };
    case "spacer":
      return { id, type, size: 1 };
  }
}

/** Úvodná stránka: Save the Date s dátumom, odpočet s odpočítavaním. */
export function starterStory(kind: CountdownData["kind"], themeId = "champagne"): StoryDoc {
  const t = STORY_THEMES.find((x) => x.id === themeId)?.theme ?? STORY_THEMES[0].theme;
  const b = <T extends StoryBlockType>(type: T, patch: Partial<Extract<StoryBlock, { type: T }>> = {}) => ({ ...newBlock(type), ...patch }) as StoryBlock;
  const blocks: StoryBlock[] =
    kind === "save-the-date"
      ? [
          b("spacer", { size: 1.5 }),
          b("label", { text: "Save the Date" }),
          b("names"),
          b("divider"),
          b("date", { format: "big", weekday: true }),
          b("place"),
          b("spacer", { size: 1 }),
          b("calendar"),
          b("spacer", { size: 1.5 }),
        ]
      : [
          b("spacer", { size: 1.5 }),
          b("label", { text: "Do svadby zostáva" }),
          b("countdown"),
          b("divider"),
          b("names"),
          b("date", { format: "long" }),
          b("place"),
          b("spacer", { size: 1 }),
          b("calendar"),
          b("spacer", { size: 1.5 }),
        ];
  return { theme: { ...t }, blocks };
}

/* ---------- validácia (server) ---------- */

const HEX = /^#[0-9a-f]{6}$/i;
const FONT_IDS = new Set(FONTS.map((f) => f.id));

const str = (v: unknown, max: number, fallback = "") => (typeof v === "string" ? v.slice(0, max) : fallback);
const num = (v: unknown, min: number, max: number, fallback: number) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 100) / 100)) : fallback;
};
const hex = (v: unknown, fallback: string) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : fallback);
const font = (v: unknown, fallback: string) => (typeof v === "string" && FONT_IDS.has(v) ? v : fallback);
const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
const bool = (v: unknown) => v === true;

/** Odkaz tlačidla: iba http(s), mailto a tel. */
export function safeUrl(v: unknown): string {
  if (typeof v !== "string") return "";
  const s = v.trim().slice(0, 500);
  if (/^mailto:|^tel:/i.test(s)) return s;
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
  } catch {
    return "";
  }
}

function sanitizeLook(v: unknown, fallback: TextLook): TextLook {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  return {
    font: pick(o.font, ["heading", "body", "script"] as const, fallback.font),
    size: num(o.size, 0.4, 3, fallback.size),
    color: pick(o.color, ["text", "accent", "muted", "c1", "c2", "c3"] as const, fallback.color),
    upper: o.upper === undefined ? fallback.upper : bool(o.upper),
    italic: o.italic === undefined ? fallback.italic : bool(o.italic),
  };
}

function sanitizeBlock(raw: unknown): StoryBlock | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const type = pick(o.type, BLOCK_ORDER, "spacer");
  if (o.type !== type) return null;
  const d = newBlock(type) as StoryBlock & { look?: TextLook };
  const id = typeof o.id === "string" && /^[a-z0-9]{1,16}$/i.test(o.id) ? o.id : d.id;
  const lk = d.look ? sanitizeLook(o.look, d.look) : undefined;
  switch (type) {
    case "label":
      return { id, type, text: str(o.text, 80), look: lk! };
    case "names":
      return { id, type, layout: pick(o.layout, ["inline", "stacked"] as const, "inline"), look: lk! };
    case "date":
      return { id, type, format: pick(o.format, ["long", "dots", "numeric", "big"] as const, "long"), weekday: bool(o.weekday), time: bool(o.time), look: lk! };
    case "place":
      return { id, type, map: bool(o.map), look: lk! };
    case "countdown":
      return { id, type, style: pick(o.style, ["cards", "minimal", "outline"] as const, "cards"), units: pick(o.units, ["full", "days"] as const, "full"), label: str(o.label, 80) };
    case "photo": {
      const url = typeof o.url === "string" && isAllowedImage(o.url) ? o.url : "";
      return {
        id,
        type,
        url,
        shape: pick(o.shape, ["rect", "rounded", "arch", "circle", "polaroid"] as const, "arch"),
        aspect: num(o.aspect, 0.5, 2, 1.25),
        width: pick(o.width, ["full", "wide", "narrow"] as const, "wide"),
        caption: str(o.caption, 120),
        focusY: num(o.focusY, 0, 100, 50),
      };
    }
    case "monogram":
      return { id, type, frame: pick(o.frame, ["circle", "arch", "none"] as const, "circle"), look: lk! };
    case "text":
      return { id, type, text: str(o.text, 1000), look: lk! };
    case "quote":
      return { id, type, text: str(o.text, 400), author: str(o.author, 80), look: lk! };
    case "divider":
      return { id, type, style: pick(o.style, ["line", "dots", "heart", "leaf", "diamond", "stars"] as const, "diamond") };
    case "button":
      return { id, type, label: str(o.label, 60), url: safeUrl(o.url), variant: pick(o.variant, ["solid", "outline"] as const, "outline") };
    case "calendar":
      return { id, type, label: str(o.label, 60), variant: pick(o.variant, ["solid", "outline"] as const, "solid") };
    case "spacer":
      return { id, type, size: num(o.size, 0.25, 6, 1) };
  }
}

export function sanitizeStory(raw: unknown): StoryDoc | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.blocks)) return null;
  const t = o.theme && typeof o.theme === "object" ? (o.theme as Record<string, unknown>) : {};
  const d = STORY_THEMES[0].theme;
  return {
    theme: {
      bg: hex(t.bg, d.bg),
      bg2: t.bg2 == null ? null : hex(t.bg2, d.bg),
      text: hex(t.text, d.text),
      accent: hex(t.accent, d.accent),
      heading: font(t.heading, d.heading),
      body: font(t.body, d.body),
      script: font(t.script, d.script),
      align: pick(t.align, ["center", "left"] as const, "center"),
      card: bool(t.card),
      frame: pick(t.frame, ["none", "line", "double", "arch"] as const, "none"),
      colors: [0, 1, 2].map((i) => hex(Array.isArray(t.colors) ? t.colors[i] : null, d.colors[i])) as [string, string, string],
    },
    blocks: o.blocks
      .slice(0, MAX_BLOCKS)
      .map(sanitizeBlock)
      .filter((b): b is StoryBlock => b != null),
  };
}

export function storyImageUrls(doc: StoryDoc): string[] {
  return doc.blocks.flatMap((b) => (b.type === "photo" && b.url ? [b.url] : []));
}
