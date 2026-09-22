import type { GuestCategory } from "@/db/schema";

/**
 * Definícia kategórií hostí — label + Tailwind farebné triedy.
 * Nastavené staticky (nie dynamicky), aby ich Tailwind JIT stihol
 * detekovať a nepokosil pri produkčnom builde.
 */
export type CategoryMeta = {
  value: GuestCategory;
  label: string;
  /** Ľavý farebný pruh + tint pozadia riadku */
  rowBar: string;
  rowBg: string;
  /** Chip / badge farby */
  chipBg: string;
  chipText: string;
  chipBorder: string;
  /** Sample dot (v selectore) */
  dot: string;
};

export const CATEGORY_META: Record<GuestCategory, CategoryMeta> = {
  bride_family: {
    value: "bride_family",
    label: "Rodina nevesty",
    rowBar: "border-l-rose-400",
    rowBg: "bg-rose-50/60",
    chipBg: "bg-rose-100",
    chipText: "text-rose-800",
    chipBorder: "border-rose-200",
    dot: "bg-rose-400",
  },
  groom_family: {
    value: "groom_family",
    label: "Rodina ženícha",
    rowBar: "border-l-sky-400",
    rowBg: "bg-sky-50/60",
    chipBg: "bg-sky-100",
    chipText: "text-sky-800",
    chipBorder: "border-sky-200",
    dot: "bg-sky-400",
  },
  bridesmaids: {
    value: "bridesmaids",
    label: "Družičky",
    rowBar: "border-l-orange-400",
    rowBg: "bg-orange-50/60",
    chipBg: "bg-orange-100",
    chipText: "text-orange-800",
    chipBorder: "border-orange-200",
    dot: "bg-orange-400",
  },
  groomsmen: {
    value: "groomsmen",
    label: "Družbovia",
    rowBar: "border-l-emerald-500",
    rowBg: "bg-emerald-50/60",
    chipBg: "bg-emerald-100",
    chipText: "text-emerald-800",
    chipBorder: "border-emerald-200",
    dot: "bg-emerald-500",
  },
  friends: {
    value: "friends",
    label: "Kamaráti",
    rowBar: "border-l-purple-500",
    rowBg: "bg-purple-50/60",
    chipBg: "bg-purple-100",
    chipText: "text-purple-800",
    chipBorder: "border-purple-200",
    dot: "bg-purple-500",
  },
};

export const CATEGORY_ORDER: GuestCategory[] = [
  "bride_family",
  "groom_family",
  "bridesmaids",
  "groomsmen",
  "friends",
];

/** Fallback pre riadok bez kategórie (null). */
export const UNCATEGORIZED_META = {
  label: "Bez kategórie",
  rowBar: "border-l-transparent",
  rowBg: "bg-white",
  chipBg: "bg-white",
  chipText: "text-slate-500",
  chipBorder: "border-slate-200 border-dashed",
  dot: "bg-slate-200",
} as const;
