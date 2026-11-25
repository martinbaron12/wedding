import { FONTS, isAllowedImage, ORNAMENTS, type Ornament } from "./designs";

/**
 * Voľný plagát 4:5 (vlastné Save the Date / odpočet). Vrstvy sa kladú na
 * seba v poradí poľa. Poloha `x`/`y` = stred vrstvy v % plagátu, šírka `w`
 * v % šírky plagátu, výška z `aspect` (výška / šírka). Veľkosti textu sú
 * v `cqi` (1 = 1 % šírky plagátu), takže plagát vyzerá rovnako v každej veľkosti.
 */

type LayerBase = {
  id: string;
  x: number;
  y: number;
  w: number;
  rotate: number;
  opacity: number;
  /** Zamknutá vrstva sa v editore nedá chytiť myšou (napr. ozdoba v pozadí). */
  locked?: boolean;
};

export type TextLayer = LayerBase & {
  type: "text";
  text: string;
  font: string;
  size: number;
  color: string;
  weight: number;
  align: "left" | "center" | "right";
  italic: boolean;
  uppercase: boolean;
  spacing: number;
  lineHeight: number;
};

export type ImageLayer = LayerBase & { type: "image"; url: string; aspect: number; radius: number; focusY: number };

export type ShapeLayer = LayerBase & {
  type: "shape";
  shape: "rect" | "ellipse" | "line";
  color: string;
  aspect: number;
  outline: boolean;
  stroke: number;
  radius: number;
};

export type OrnamentLayer = LayerBase & { type: "ornament"; ornament: Exclude<Ornament, "none">; color: string };

/** Ozdobné linky a tvary (kreslia sa ako SVG v `components/decos.tsx`). */
export const DECOS = [
  // Linky
  { id: "line-diamond", label: "Linka s kosoštvorcom", group: "line", h: 24 },
  { id: "line-dot", label: "Linka s bodkou", group: "line", h: 24 },
  { id: "line-heart", label: "Linka so srdiečkom", group: "line", h: 24 },
  { id: "line-stars", label: "Linka s hviezdičkami", group: "line", h: 24 },
  { id: "line-circle", label: "Linka s krúžkom", group: "line", h: 24 },
  { id: "line-double", label: "Dvojitá linka", group: "line", h: 24 },
  { id: "line-taper", label: "Zúžená linka", group: "line", h: 24 },
  { id: "line-dashed", label: "Prerušovaná", group: "line", h: 24 },
  { id: "line-dotted", label: "Bodkovaná", group: "line", h: 24 },
  { id: "wave", label: "Vlnka", group: "line", h: 24 },
  { id: "scallop", label: "Oblúčiky", group: "line", h: 24 },
  { id: "flourish", label: "Ornament", group: "line", h: 40 },
  { id: "branch", label: "Vetvička", group: "line", h: 40 },
  { id: "laurel-line", label: "Vavrín", group: "line", h: 40 },
  { id: "deco-line", label: "Art deco", group: "line", h: 40 },
  // Tvary a rámy
  { id: "ring", label: "Kruh", group: "shape", h: 200 },
  { id: "ring-double", label: "Dvojitý kruh", group: "shape", h: 200 },
  { id: "scallop-circle", label: "Vlnitý kruh", group: "shape", h: 200 },
  { id: "wreath", label: "Veniec", group: "shape", h: 200 },
  { id: "arch", label: "Oblúk", group: "shape", h: 250 },
  { id: "arch-double", label: "Dvojitý oblúk", group: "shape", h: 250 },
  { id: "corners", label: "Rám s rohmi", group: "shape", h: 250 },
  { id: "frame-double", label: "Dvojitý rám", group: "shape", h: 250 },
  { id: "octagon", label: "Osemuholník", group: "shape", h: 200 },
  { id: "diamond", label: "Kosoštvorec", group: "shape", h: 200 },
  { id: "heart", label: "Srdce", group: "shape", h: 190 },
  { id: "rings", label: "Prstienky", group: "shape", h: 130 },
  { id: "sparkle", label: "Iskra", group: "shape", h: 200 },
  { id: "ribbon", label: "Stuha", group: "shape", h: 60 },
] as const;
export type DecoId = (typeof DECOS)[number]["id"];
export const DECO_IDS = DECOS.map((d) => d.id) as DecoId[];
export const decoInfo = (id: DecoId) => DECOS.find((d) => d.id === id) ?? DECOS[0];

export type DecoLayer = LayerBase & { type: "deco"; deco: DecoId; color: string; stroke: number };

export type CountdownLayer = LayerBase & {
  type: "countdown";
  font: string;
  size: number;
  color: string;
  /** `full` = dni, hodiny, minúty, sekundy; `days` = iba dni. */
  units: "full" | "days";
};

export type CanvasLayer = TextLayer | ImageLayer | ShapeLayer | OrnamentLayer | DecoLayer | CountdownLayer;
export type LayerType = CanvasLayer["type"];

export type CanvasDoc = { bg: string; bg2: string | null; layers: CanvasLayer[] };

export const MAX_LAYERS = 60;

export const LAYER_LABELS: Record<LayerType, string> = {
  text: "Text",
  image: "Fotka",
  shape: "Tvar",
  ornament: "Ozdoba",
  deco: "Linky a tvary",
  countdown: "Odpočítavanie",
};

export function newLayerId(): string {
  return Math.random().toString(36).slice(2, 10);
}

const base = (): LayerBase => ({ id: newLayerId(), x: 50, y: 50, w: 60, rotate: 0, opacity: 1 });

export function newLayer(type: LayerType, color = "#3a3226"): CanvasLayer {
  switch (type) {
    case "text":
      return { ...base(), type, text: "Nový text", font: "cormorant", size: 6, color, weight: 400, align: "center", italic: false, uppercase: false, spacing: 0, lineHeight: 1.15 };
    case "image":
      return { ...base(), type, url: "", aspect: 1.25, radius: 0, focusY: 50 };
    case "shape":
      return { ...base(), type, shape: "rect", color, aspect: 0.6, outline: true, stroke: 0.4, radius: 0, w: 70 };
    case "ornament":
      return { ...base(), type, ornament: "leaves", color, w: 100 };
    case "deco":
      return { ...base(), type, deco: "line-diamond", color, stroke: 1, w: 60 };
    case "countdown":
      return { ...base(), type, font: "cormorant", size: 7, color, units: "full", w: 80 };
  }
}

/** Úvodný plagát vlastného Save the Date. */
export function starterCanvas(names: string, dateText: string, eyebrow = "Save the Date"): CanvasDoc {
  const ink = "#3a3226";
  const t = (patch: Partial<TextLayer>): TextLayer => ({ ...(newLayer("text", ink) as TextLayer), ...patch });
  return {
    bg: "#fbf7f1",
    bg2: "#efe4d3",
    layers: [
      { ...(newLayer("shape", "#a8854a") as ShapeLayer), x: 50, y: 50, w: 88, aspect: 1.13, outline: true, stroke: 0.35 },
      t({ text: eyebrow.toUpperCase(), y: 24, size: 3.6, font: "cinzel", spacing: 0.3, w: 80 }),
      t({ text: names, y: 42, size: 11, font: "greatvibes", w: 90 }),
      t({ text: dateText, y: 60, size: 4.6, font: "cormorant", spacing: 0.08, w: 80 }),
    ],
  };
}

/* ---------- validácia (server) ---------- */

const HEX = /^#[0-9a-f]{6}$/i;
const FONT_IDS = new Set(FONTS.map((f) => f.id));

const num = (v: unknown, min: number, max: number, fallback: number) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 1000) / 1000)) : fallback;
};
const color = (v: unknown, fallback: string) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : fallback);
const font = (v: unknown) => (typeof v === "string" && FONT_IDS.has(v) ? v : "cormorant");
const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;

function sanitizeLayer(raw: unknown): CanvasLayer | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const b: LayerBase = {
    id: typeof o.id === "string" && /^[a-z0-9]{1,16}$/i.test(o.id) ? o.id : newLayerId(),
    x: num(o.x, -50, 150, 50),
    y: num(o.y, -50, 150, 50),
    w: num(o.w, 2, 200, 60),
    rotate: num(o.rotate, -180, 180, 0),
    opacity: num(o.opacity, 0, 1, 1),
    ...(o.locked === true ? { locked: true } : {}),
  };
  switch (o.type) {
    case "text":
      return {
        ...b,
        type: "text",
        text: typeof o.text === "string" ? o.text.slice(0, 400) : "",
        font: font(o.font),
        size: num(o.size, 0.5, 40, 6),
        color: color(o.color, "#222222"),
        weight: num(o.weight, 100, 900, 400),
        align: pick(o.align, ["left", "center", "right"] as const, "center"),
        italic: o.italic === true,
        uppercase: o.uppercase === true,
        spacing: num(o.spacing, -0.1, 1, 0),
        lineHeight: num(o.lineHeight, 0.7, 2.5, 1.15),
      };
    case "image":
      if (typeof o.url !== "string" || !isAllowedImage(o.url)) return null;
      return { ...b, type: "image", url: o.url, aspect: num(o.aspect, 0.1, 10, 1), radius: num(o.radius, 0, 50, 0), focusY: num(o.focusY, 0, 100, 50) };
    case "shape":
      return {
        ...b,
        type: "shape",
        shape: pick(o.shape, ["rect", "ellipse", "line"] as const, "rect"),
        color: color(o.color, "#222222"),
        aspect: num(o.aspect, 0.01, 10, 1),
        outline: o.outline === true,
        stroke: num(o.stroke, 0.05, 10, 0.4),
        radius: num(o.radius, 0, 50, 0),
      };
    case "ornament":
      return {
        ...b,
        type: "ornament",
        ornament: pick(o.ornament, ORNAMENTS.filter((x) => x !== "none") as Exclude<Ornament, "none">[], "leaves"),
        color: color(o.color, "#222222"),
      };
    case "deco":
      return {
        ...b,
        type: "deco",
        deco: pick(o.deco, DECO_IDS, "line-diamond"),
        color: color(o.color, "#222222"),
        stroke: num(o.stroke, 0.2, 5, 1),
      };
    case "countdown":
      return {
        ...b,
        type: "countdown",
        font: font(o.font),
        size: num(o.size, 1, 30, 7),
        color: color(o.color, "#222222"),
        units: pick(o.units, ["full", "days"] as const, "full"),
      };
    default:
      return null;
  }
}

export function sanitizeCanvas(raw: unknown): CanvasDoc | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.layers)) return null;
  return {
    bg: color(o.bg, "#ffffff"),
    bg2: o.bg2 == null ? null : color(o.bg2, "#ffffff"),
    layers: o.layers
      .slice(0, MAX_LAYERS)
      .map(sanitizeLayer)
      .filter((l): l is CanvasLayer => l != null),
  };
}

/** Výška vrstvy v % výšky plagátu (plagát je 4:5 → výška = 1.25 × šírka). */
export function layerHeightPct(l: CanvasLayer): number | null {
  if (l.type === "image" || l.type === "shape") return (l.w * l.aspect) / 1.25;
  if (l.type === "ornament") return l.w;
  return null;
}
