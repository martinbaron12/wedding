import type { GuestCategoryRow } from "@/db/schema";

/**
 * Kategórie hostí si každá svadba nastaví sama (tabuľka `guest_categories`).
 * Tu je iba paleta farieb, z ktorej sa vyberá — Tailwind triedy sú napísané
 * staticky, aby ich Tailwind pri builde našiel (dynamicky zložené by vypadli).
 */
export type ColorMeta = {
  /** Názov farby vo výbere */
  name: string;
  /** Koliesko s iniciálami pred menom hosťa */
  avatar: string;
  /** Chip / badge farby */
  chipBg: string;
  chipText: string;
  chipBorder: string;
  /** Bodka (vo výbere, filtri) */
  dot: string;
};

export const CATEGORY_COLORS = {
  rose: { name: "Ružová", avatar: "bg-rose-100 text-rose-700", chipBg: "bg-rose-100", chipText: "text-rose-800", chipBorder: "border-rose-200", dot: "bg-rose-400" },
  sky: { name: "Modrá", avatar: "bg-sky-100 text-sky-700", chipBg: "bg-sky-100", chipText: "text-sky-800", chipBorder: "border-sky-200", dot: "bg-sky-400" },
  orange: { name: "Oranžová", avatar: "bg-orange-100 text-orange-700", chipBg: "bg-orange-100", chipText: "text-orange-800", chipBorder: "border-orange-200", dot: "bg-orange-400" },
  emerald: { name: "Zelená", avatar: "bg-emerald-100 text-emerald-700", chipBg: "bg-emerald-100", chipText: "text-emerald-800", chipBorder: "border-emerald-200", dot: "bg-emerald-500" },
  purple: { name: "Fialová", avatar: "bg-purple-100 text-purple-700", chipBg: "bg-purple-100", chipText: "text-purple-800", chipBorder: "border-purple-200", dot: "bg-purple-500" },
  amber: { name: "Žltá", avatar: "bg-amber-100 text-amber-700", chipBg: "bg-amber-100", chipText: "text-amber-800", chipBorder: "border-amber-200", dot: "bg-amber-400" },
  teal: { name: "Tyrkysová", avatar: "bg-teal-100 text-teal-700", chipBg: "bg-teal-100", chipText: "text-teal-800", chipBorder: "border-teal-200", dot: "bg-teal-500" },
  indigo: { name: "Indigová", avatar: "bg-indigo-100 text-indigo-700", chipBg: "bg-indigo-100", chipText: "text-indigo-800", chipBorder: "border-indigo-200", dot: "bg-indigo-500" },
  pink: { name: "Cyklámenová", avatar: "bg-pink-100 text-pink-700", chipBg: "bg-pink-100", chipText: "text-pink-800", chipBorder: "border-pink-200", dot: "bg-pink-500" },
  lime: { name: "Limetková", avatar: "bg-lime-100 text-lime-700", chipBg: "bg-lime-100", chipText: "text-lime-800", chipBorder: "border-lime-200", dot: "bg-lime-500" },
  stone: { name: "Béžová", avatar: "bg-stone-200 text-stone-700", chipBg: "bg-stone-100", chipText: "text-stone-700", chipBorder: "border-stone-300", dot: "bg-stone-400" },
  slate: { name: "Sivá", avatar: "bg-slate-200 text-slate-700", chipBg: "bg-slate-100", chipText: "text-slate-700", chipBorder: "border-slate-300", dot: "bg-slate-500" },
} satisfies Record<string, ColorMeta>;

export type CategoryColor = keyof typeof CATEGORY_COLORS;

export function isCategoryColor(v: unknown): v is CategoryColor {
  return typeof v === "string" && Object.hasOwn(CATEGORY_COLORS, v);
}

/** Kategórie, ktoré dostane každá nová svadba (dajú sa zmeniť). */
export const DEFAULT_CATEGORIES: { label: string; color: CategoryColor }[] = [
  { label: "Rodina nevesty", color: "rose" },
  { label: "Rodina ženícha", color: "sky" },
  { label: "Družičky", color: "orange" },
  { label: "Družbovia", color: "emerald" },
  { label: "Kamaráti", color: "purple" },
];

export type CategoryMeta = ColorMeta & { label: string };

/** Fallback pre hosťa bez kategórie (null). */
export const UNCATEGORIZED_META: CategoryMeta = {
  name: "",
  label: "Bez kategórie",
  avatar: "bg-brand-50 text-brand-600",
  chipBg: "bg-white",
  chipText: "text-slate-500",
  chipBorder: "border-slate-200 border-dashed",
  dot: "bg-slate-200",
};

/** Farby + názov kategórie; neznáma (napr. práve zmazaná) = bez kategórie. */
export function categoryMeta(
  categories: GuestCategoryRow[],
  categoryId: number | null,
): CategoryMeta {
  const cat = categoryId === null ? undefined : categories.find((c) => c.id === categoryId);
  if (!cat) return UNCATEGORIZED_META;
  const color = isCategoryColor(cat.color) ? CATEGORY_COLORS[cat.color] : CATEGORY_COLORS.slate;
  return { ...color, label: cat.label };
}

/**
 * Kategórie hosťa, ktoré ešte existujú, v poradí kategórií svadby
 * (zmazané / neznáme ID vynechá).
 */
export function guestCategoryIds(categories: GuestCategoryRow[], categoryIds: number[]): number[] {
  const set = new Set(categoryIds);
  return categories.filter((c) => set.has(c.id)).map((c) => c.id);
}

/** Farby hosťa (koliesko, zasadací poriadok) — podľa jeho prvej kategórie. */
export function guestMeta(categories: GuestCategoryRow[], categoryIds: number[]): CategoryMeta {
  return categoryMeta(categories, guestCategoryIds(categories, categoryIds)[0] ?? null);
}
