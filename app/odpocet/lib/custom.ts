import { sanitizeCanvas, type CanvasDoc } from "./canvas";
import { isAllowedImage, parseData, type CountdownData, type ParseError } from "./designs";
import { sanitizeStory, storyImageUrls, type StoryDoc } from "./story";

/**
 * Vlastný dizajn odpočtu / Save the Date namiesto šablóny:
 *   blocks — stránka z malých blokov (mená, dátum, odpočítavanie, fotka…)
 *   canvas — voľný plagát 4:5
 */
export type CustomDesign = { type: "blocks"; story: StoryDoc } | { type: "canvas"; canvas: CanvasDoc };

export const MAX_CUSTOM_JSON = 300_000;

export function parseCustom(raw: unknown): CustomDesign | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (o.type === "blocks") {
    const story = sanitizeStory(o.story);
    return story ? { type: "blocks", story } : null;
  }
  if (o.type === "canvas") {
    const canvas = sanitizeCanvas(o.canvas);
    return canvas ? { type: "canvas", canvas } : null;
  }
  return null;
}

/** `parseData` + vlastný dizajn. */
export function parseCountdown(input: unknown): { ok: true; data: CountdownData } | { ok: false; error: ParseError } {
  const parsed = parseData(input);
  if (!parsed.ok) return parsed;
  const raw = input && typeof input === "object" ? (input as Record<string, unknown>).custom : null;
  if (raw != null && JSON.stringify(raw).length > MAX_CUSTOM_JSON) return { ok: false, error: "invalid" };
  const custom = raw == null ? null : parseCustom(raw);
  if (raw != null && !custom) return { ok: false, error: "invalid" };
  return { ok: true, data: { ...parsed.data, custom, kind: custom ? customKind(custom) : parsed.data.kind } };
}

/**
 * Vlastný dizajn si druh neurčuje prepínačom: s odpočítavaním je to odpočet,
 * bez neho Save the Date (podľa toho sa líši text a obrázok pri zdieľaní).
 */
export function customKind(custom: CustomDesign): CountdownData["kind"] {
  const hasCountdown = custom.type === "blocks" ? custom.story.blocks.some((b) => b.type === "countdown") : custom.canvas.layers.some((l) => l.type === "countdown");
  return hasCountdown ? "countdown" : "save-the-date";
}

/** Všetky fotky odpočtu (na zmazanie z úložiska, keď sa prestanú používať). */
export function countdownImageUrls(data: CountdownData): string[] {
  const urls = data.image ? [data.image] : [];
  const c = data.custom;
  if (c?.type === "blocks") urls.push(...storyImageUrls(c.story));
  if (c?.type === "canvas") for (const l of c.canvas.layers) if (l.type === "image") urls.push(l.url);
  return [...new Set(urls)].filter(isAllowedImage);
}
