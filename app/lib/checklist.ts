/**
 * Svadobný checklist — kategórie, urgencia, kto úlohu rieši a odporúčaný plán.
 * Bez importov z DB, používa ho server (app/actions/checklist.ts) aj klient
 * (app/checklist/ChecklistClient.tsx).
 */

/**
 * Kedy sa úloha z odporúčaného plánu robí — koľko dní pred svadbou
 * (záporné = po svadbe). Z neho sa pri načítaní plánu vypočíta termín.
 */
export const TEMPLATE_DAYS_BEFORE: Record<string, number> = {
  "12m": 365,
  "9m": 270,
  "6m": 180,
  "3m": 90,
  "1m": 30,
  "2w": 7,
  week: 1,
  day: 0,
  after: -30,
};

/* ---------- urgencia ---------- */

export type PriorityKey = "" | "low" | "medium" | "high" | "urgent";

export const PRIORITIES: { key: PriorityKey; label: string; short: string; emoji: string; rank: number; badge: string }[] = [
  { key: "urgent", label: "Urgentné", short: "Urgentné", emoji: "🔥", rank: 4, badge: "bg-rose-100 text-rose-700 border-rose-200 font-semibold" },
  { key: "high", label: "Vysoká", short: "Vysoká", emoji: "🔺", rank: 3, badge: "bg-orange-100 text-orange-700 border-orange-200" },
  { key: "medium", label: "Stredná", short: "Stredná", emoji: "🔸", rank: 2, badge: "bg-amber-50 text-amber-700 border-amber-200" },
  { key: "low", label: "Nízka", short: "Nízka", emoji: "🔹", rank: 1, badge: "bg-sky-50 text-sky-700 border-sky-200" },
  { key: "", label: "Bez urgencie", short: "—", emoji: "·", rank: 0, badge: "bg-slate-50 text-slate-500 border-slate-200" },
];

/* ---------- stav úlohy ---------- */

export type TaskStatus = "todo" | "progress" | "done";

export const STATUSES: { key: TaskStatus; label: string; emoji: string; rank: number; badge: string }[] = [
  { key: "todo", label: "Nezačatá", emoji: "○", rank: 1, badge: "bg-slate-50 text-slate-600 border-slate-200" },
  { key: "progress", label: "V procese", emoji: "◐", rank: 0, badge: "bg-amber-50 text-amber-800 border-amber-300 font-semibold" },
  { key: "done", label: "Hotová", emoji: "✓", rank: 2, badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
];

export function statusOf(t: { done: boolean; inProgress: boolean }): TaskStatus {
  return t.done ? "done" : t.inProgress ? "progress" : "todo";
}

export function statusInfo(key: TaskStatus) {
  return STATUSES.find((s) => s.key === key) ?? STATUSES[0];
}

/** Stav → stĺpce v DB (`done` ostáva kvôli kompatibilite hlavným príznakom). */
export function statusPatch(status: TaskStatus): { done: boolean; inProgress: boolean } {
  return { done: status === "done", inProgress: status === "progress" };
}

export function isPriority(v: unknown): v is PriorityKey {
  return typeof v === "string" && PRIORITIES.some((p) => p.key === v);
}

export function priorityOf(key: string) {
  return PRIORITIES.find((p) => p.key === key) ?? PRIORITIES[PRIORITIES.length - 1];
}

/* ---------- odkaz ---------- */

/** Odkaz od používateľa → platná http(s) adresa, "" = žiadny. Vyhodí chybu pri nezmysle. */
export function cleanLink(v: unknown): string {
  let s = String(v ?? "").trim();
  if (!s) return "";
  if (s.length > 500) throw new Error("Odkaz je príliš dlhý.");
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s}`;
  let url: URL;
  try {
    url = new URL(s);
  } catch {
    throw new Error("Neplatný odkaz.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Odkaz musí začínať http:// alebo https://.");
  return url.toString();
}

/** Krátky popis odkazu — doména bez www. */
export function linkLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Ikonky na výber pri kategórii — dá sa zadať aj ľubovoľné iné emoji. */
export const EMOJI_CHOICES = [
  "💍", "💕", "💖", "💞", "🥂", "🍾", "🎉", "🎊", "✨", "🌟",
  "🗓️", "📋", "📝", "✅", "📌", "⏳", "🔔", "💌", "✉️", "🎁",
  "👗", "🤵", "👰", "👠", "💄", "💅", "💐", "🌸", "🌹", "🌷",
  "🎶", "🎵", "💃", "🕺", "📸", "🎂", "🍰", "🍽️", "🏛️", "⛪",
  "💒", "🏰", "🚗", "✈️", "🌴", "🏝️", "🌅", "🌙", "☀️", "🍀",
] as const;

/** Jedno emoji / znak (jeden grafém), max 16 jednotiek UTF-16. */
export function cleanEmoji(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!s || s.length > 16) return null;
  const n = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s)].length;
  return n === 1 ? s : null;
}


/** Kľúč kategórie — predvolené „venue“, „food“…; vlastné „c“ + náhodné znaky. */
export type CategoryKey = string;

export const CATEGORY_COLORS = ["sky", "orange", "rose", "indigo", "purple", "pink", "emerald", "amber", "teal", "slate", "lime", "red"] as const;
export type CategoryColor = (typeof CATEGORY_COLORS)[number];

/** Statické Tailwind triedy (dynamicky zložené by build vyhodil). */
export const COLOR_STYLES: Record<CategoryColor, { chip: string; bar: string; glow: string; swatch: string }> = {
  sky: { chip: "bg-sky-100 text-sky-800 border-sky-200", bar: "from-sky-400 to-sky-600", glow: "shadow-sky-500/20", swatch: "bg-sky-400" },
  orange: { chip: "bg-orange-100 text-orange-800 border-orange-200", bar: "from-orange-300 to-orange-500", glow: "shadow-orange-500/20", swatch: "bg-orange-400" },
  rose: { chip: "bg-rose-100 text-rose-800 border-rose-200", bar: "from-rose-300 to-rose-500", glow: "shadow-rose-500/20", swatch: "bg-rose-400" },
  indigo: { chip: "bg-indigo-100 text-indigo-800 border-indigo-200", bar: "from-indigo-300 to-indigo-500", glow: "shadow-indigo-500/20", swatch: "bg-indigo-400" },
  purple: { chip: "bg-purple-100 text-purple-800 border-purple-200", bar: "from-purple-300 to-purple-500", glow: "shadow-purple-500/20", swatch: "bg-purple-400" },
  pink: { chip: "bg-pink-100 text-pink-800 border-pink-200", bar: "from-pink-300 to-pink-500", glow: "shadow-pink-500/20", swatch: "bg-pink-400" },
  emerald: { chip: "bg-emerald-100 text-emerald-800 border-emerald-200", bar: "from-emerald-300 to-emerald-500", glow: "shadow-emerald-500/20", swatch: "bg-emerald-400" },
  amber: { chip: "bg-amber-100 text-amber-800 border-amber-200", bar: "from-amber-300 to-amber-500", glow: "shadow-amber-500/20", swatch: "bg-amber-400" },
  teal: { chip: "bg-teal-100 text-teal-800 border-teal-200", bar: "from-teal-300 to-teal-500", glow: "shadow-teal-500/20", swatch: "bg-teal-400" },
  slate: { chip: "bg-slate-100 text-slate-700 border-slate-200", bar: "from-slate-300 to-slate-500", glow: "shadow-slate-500/20", swatch: "bg-slate-400" },
  lime: { chip: "bg-lime-100 text-lime-800 border-lime-200", bar: "from-lime-300 to-lime-500", glow: "shadow-lime-500/20", swatch: "bg-lime-400" },
  red: { chip: "bg-red-100 text-red-800 border-red-200", bar: "from-red-300 to-red-500", glow: "shadow-red-500/20", swatch: "bg-red-400" },
};

/** Uložená kategória (checklist aj rozpočet). */
export type CategoryDef = { key: CategoryKey; label: string; emoji: string; color: CategoryColor };

/** Kategória aj s triedami na zobrazenie. */
export type ChecklistCategory = CategoryDef & { chip: string; bar: string; glow: string; swatch: string };

export const DEFAULT_CATEGORIES: CategoryDef[] = [
  { key: "venue", label: "Miesto a obrad", emoji: "🏛️", color: "sky" },
  { key: "food", label: "Jedlo a torta", emoji: "🍰", color: "orange" },
  { key: "attire", label: "Oblečenie a krása", emoji: "👗", color: "rose" },
  { key: "photo", label: "Foto a video", emoji: "📸", color: "indigo" },
  { key: "music", label: "Hudba a zábava", emoji: "🎶", color: "purple" },
  { key: "guests", label: "Hostia a pozvánky", emoji: "💌", color: "pink" },
  { key: "decor", label: "Výzdoba a kvety", emoji: "💐", color: "emerald" },
  { key: "paper", label: "Úrady a papiere", emoji: "📜", color: "amber" },
  { key: "travel", label: "Svadobná cesta", emoji: "✈️", color: "teal" },
  { key: "other", label: "Ostatné", emoji: "✨", color: "slate" },
];

export const MAX_CATEGORIES = 30;

function styled(c: CategoryDef): ChecklistCategory {
  return { ...c, ...(COLOR_STYLES[c.color] ?? COLOR_STYLES.slate) };
}

/** Kategórie svadby — uložené vlastné, inak predvolené (poradie ako uložené). */
export function resolveCategories(stored: ReadonlyArray<Omit<CategoryDef, "color"> & { color: string }> | null | undefined): ChecklistCategory[] {
  const list = stored?.length ? stored : DEFAULT_CATEGORIES;
  return list.map((c) => styled({ ...c, color: CATEGORY_COLORS.includes(c.color as CategoryColor) ? (c.color as CategoryColor) : "slate" }));
}

/** Kategória úlohy / položky; neznámu (napr. zmazanú) zaradí do poslednej. */
export function categoryOf<T extends CategoryDef>(categories: T[], key: string): T {
  return categories.find((c) => c.key === key) ?? categories.find((c) => c.key === "other") ?? categories[categories.length - 1];
}

/** Kategória pre úlohu / položku z odporúčaného plánu. */
export function templateCategory(categories: CategoryDef[], key: CategoryKey): CategoryKey {
  return categoryOf(categories, key).key;
}

export function newCategoryKey(): CategoryKey {
  return "c" + Math.random().toString(36).slice(2, 8);
}

/** Overí kategórie od klienta. */
export function cleanCategories(v: unknown): CategoryDef[] {
  if (!Array.isArray(v) || v.length === 0) throw new Error("Aspoň jedna kategória musí ostať.");
  if (v.length > MAX_CATEGORIES) throw new Error(`Najviac ${MAX_CATEGORIES} kategórií.`);
  const keys = new Set<string>();
  return v.map((raw): CategoryDef => {
    const c = (raw ?? {}) as Record<string, unknown>;
    const key = String(c.key ?? "");
    if (!/^[a-z0-9]{1,20}$/.test(key) || keys.has(key)) throw new Error("Neplatná kategória.");
    keys.add(key);
    const label = String(c.label ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    if (!label) throw new Error("Každá kategória potrebuje názov.");
    const emoji = cleanEmoji(c.emoji);
    if (!emoji) throw new Error("Ikonka kategórie musí byť jedno emoji.");
    const color = CATEGORY_COLORS.includes(c.color as CategoryColor) ? (c.color as CategoryColor) : "slate";
    return { key, label, emoji, color };
  });
}

export type AssigneeKey = "" | "both" | "bride" | "groom" | "family";

export const ASSIGNEES: { key: AssigneeKey; label: string; emoji: string }[] = [
  { key: "", label: "Nepriradené", emoji: "·" },
  { key: "both", label: "Spolu", emoji: "💞" },
  { key: "bride", label: "Nevesta", emoji: "👰" },
  { key: "groom", label: "Ženích", emoji: "🤵" },
  { key: "family", label: "Rodina / svedkovia", emoji: "👪" },
];

export function isAssignee(v: unknown): v is AssigneeKey {
  return typeof v === "string" && ASSIGNEES.some((a) => a.key === v);
}

/* ---------- dátumy (YYYY-MM-DD, bez časových pásiem) ---------- */

const DAY = 86_400_000;

/** YYYY-MM-DD → počet dní od epochy (v UTC, takže bez posunov pri letnom čase). */
export function dayNumber(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / DAY);
}

export function isoFromDayNumber(n: number): string {
  return new Date(n * DAY).toISOString().slice(0, 10);
}

/** Dnešok v lokálnom čase prehliadača / servera ako YYYY-MM-DD. */
export function todayIso(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Platný a úplný dátum YYYY-MM-DD v rozumnom rozsahu rokov. Rozsah zároveň
 * odfiltruje rozpísaný rok z `<input type="date">` (0002, 0020, 0202…)
 * a roky 0–99, ktoré by Date.UTC posunul na 1900–1999.
 */
export function isIsoDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const year = Number(v.slice(0, 4));
  if (year < 1900 || year > 2200) return false;
  return isoFromDayNumber(dayNumber(v)) === v;
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d}. ${m}. ${y}`;
}

/** Slovenské skloňovanie: plural(5, "deň", "dni", "dní"). */
export function plural(n: number, one: string, few: string, many: string): string {
  const a = Math.abs(n);
  return a === 1 ? one : a >= 2 && a <= 4 ? few : many;
}

/* ---------- odporúčaný plán ---------- */

export type TemplateTask = {
  title: string;
  /** Kedy sa robí — kľúč z TEMPLATE_DAYS_BEFORE. */
  phase: string;
  category: CategoryKey;
  assignee?: AssigneeKey;
  starred?: boolean;
  notes?: string;
  subtasks?: string[];
};

export const TEMPLATE_TASKS: TemplateTask[] = [
  // 12+ mesiacov
  { title: "Dohodnúť rozpočet svadby", phase: "12m", category: "other", assignee: "both", starred: true, subtasks: ["Kto koľko prispeje", "Rezerva 10 %", "Tabuľka výdavkov"] },
  { title: "Vybrať termín svadby", phase: "12m", category: "venue", assignee: "both", starred: true },
  { title: "Zostaviť predbežný zoznam hostí", phase: "12m", category: "guests", assignee: "both" },
  { title: "Rezervovať miesto obradu", phase: "12m", category: "venue", assignee: "both", starred: true },
  { title: "Rezervovať miesto hostiny", phase: "12m", category: "venue", assignee: "both", starred: true, subtasks: ["Obhliadka 2–3 miest", "Podpísať zmluvu", "Zaplatiť zálohu"] },
  { title: "Vybrať svedkov", phase: "12m", category: "paper", assignee: "both" },

  // 9–12 mesiacov
  { title: "Rezervovať fotografa", phase: "9m", category: "photo", assignee: "both", starred: true },
  { title: "Rezervovať kameramana", phase: "9m", category: "photo", assignee: "both" },
  { title: "Rezervovať DJ-a alebo kapelu", phase: "9m", category: "music", assignee: "groom" },
  { title: "Vybrať svadobného koordinátora / starejšieho", phase: "9m", category: "other", assignee: "both" },
  { title: "Spustiť svadobnú stránku", phase: "9m", category: "guests", assignee: "both", notes: "Hostia na nej nájdu všetky informácie a potvrdia účasť." },
  { title: "Rozoslať Save the Date", phase: "9m", category: "guests", assignee: "both" },

  // 6–9 mesiacov
  { title: "Vybrať svadobné šaty", phase: "6m", category: "attire", assignee: "bride", starred: true, subtasks: ["Inšpirácia", "Skúšky v salónoch", "Objednávka"] },
  { title: "Dohodnúť catering a menu", phase: "6m", category: "food", assignee: "both" },
  { title: "Objednať svadobnú tortu", phase: "6m", category: "food", assignee: "bride" },
  { title: "Vybrať floristu a výzdobu", phase: "6m", category: "decor", assignee: "bride" },
  { title: "Naplánovať svadobnú cestu", phase: "6m", category: "travel", assignee: "both", subtasks: ["Destinácia", "Letenky", "Ubytovanie", "Platnosť pasov"] },
  { title: "Zabezpečiť ubytovanie pre hostí", phase: "6m", category: "guests", assignee: "family" },

  // 3–6 mesiacov
  { title: "Rozoslať pozvánky", phase: "3m", category: "guests", assignee: "both", starred: true },
  { title: "Vybrať oblek pre ženícha", phase: "3m", category: "attire", assignee: "groom" },
  { title: "Kúpiť obrúčky", phase: "3m", category: "attire", assignee: "both", starred: true },
  { title: "Vybaviť doklady na matrike", phase: "3m", category: "paper", assignee: "both", starred: true, notes: "Žiadosť o uzavretie manželstva sa podáva najneskôr 3 mesiace pred obradom.", subtasks: ["Rodné listy", "Občianske preukazy", "Žiadosť na matrike"] },
  { title: "Objednať svadobné auto / dopravu hostí", phase: "3m", category: "other", assignee: "groom" },
  { title: "Kúpiť šaty pre družičky", phase: "3m", category: "attire", assignee: "bride" },
  { title: "Dohodnúť program a hry na svadbu", phase: "3m", category: "music", assignee: "family" },

  // 1–3 mesiace
  { title: "Skúška účesu a líčenia", phase: "1m", category: "attire", assignee: "bride" },
  { title: "Kúpiť svadobné topánky a doplnky", phase: "1m", category: "attire", assignee: "bride" },
  { title: "Pripraviť playlist a prvý tanec", phase: "1m", category: "music", assignee: "both", subtasks: ["Vybrať pieseň na prvý tanec", "Hodiny tanca", "Must-play a do-not-play zoznam pre DJ-a"] },
  { title: "Objednať výslužku a koláče", phase: "1m", category: "food", assignee: "family" },
  { title: "Kúpiť darčeky pre rodičov a svedkov", phase: "1m", category: "other", assignee: "both" },
  { title: "Pripraviť menovky, menu a zasadací poriadok", phase: "1m", category: "decor", assignee: "both" },

  // posledný mesiac
  { title: "Uzavrieť zoznam potvrdených hostí", phase: "2w", category: "guests", assignee: "both", starred: true },
  { title: "Nahlásiť finálny počet ľuďom na catering", phase: "2w", category: "food", assignee: "both" },
  { title: "Posledná skúška šiat", phase: "2w", category: "attire", assignee: "bride" },
  { title: "Poslať harmonogram dňa dodávateľom", phase: "2w", category: "other", assignee: "both", subtasks: ["Fotograf", "DJ / kapela", "Catering", "Florista"] },
  { title: "Rozlúčka so slobodou", phase: "2w", category: "other", assignee: "family" },

  // posledný týždeň
  { title: "Pripraviť obálky s platbami dodávateľom", phase: "week", category: "other", assignee: "groom" },
  { title: "Manikúra, pedikúra, kaderník", phase: "week", category: "attire", assignee: "bride" },
  { title: "Zbaliť núdzovú svadobnú taštičku", phase: "week", category: "other", assignee: "bride", subtasks: ["Ihla a niť", "Náplasti", "Lieky", "Púder a rúž", "Nabíjačka"] },
  { title: "Odovzdať výzdobu na miesto hostiny", phase: "week", category: "decor", assignee: "family" },
  { title: "Vyspať sa 😴", phase: "week", category: "other", assignee: "both" },

  // Deň D
  { title: "Obrúčky a doklady so sebou", phase: "day", category: "paper", assignee: "groom", starred: true },
  { title: "Raňajky — nezabudnúť sa najesť", phase: "day", category: "food", assignee: "both" },
  { title: "Užiť si každú chvíľu 💛", phase: "day", category: "other", assignee: "both" },

  // po svadbe
  { title: "Poďakovať hosťom", phase: "after", category: "guests", assignee: "both" },
  { title: "Vybaviť zmenu priezviska a dokladov", phase: "after", category: "paper", assignee: "bride", subtasks: ["Občiansky preukaz", "Pas", "Banka", "Zamestnávateľ", "Poisťovňa"] },
  { title: "Vybrať fotky do albumu", phase: "after", category: "photo", assignee: "both" },
  { title: "Dať šaty do čistiarne", phase: "after", category: "attire", assignee: "bride" },
];
