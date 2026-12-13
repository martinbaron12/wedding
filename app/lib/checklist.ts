/**
 * Svadobný checklist — fázy, kategórie, kto úlohu rieši a odporúčaný plán.
 * Bez importov z DB, používa ho server (app/actions/checklist.ts) aj klient
 * (app/checklist/ChecklistClient.tsx).
 */

export type PhaseKey = "12m" | "9m" | "6m" | "3m" | "1m" | "2w" | "week" | "day" | "after";

export type Phase = {
  key: PhaseKey;
  label: string;
  short: string;
  /** Odporúčaný termín: koľko dní pred svadbou (záporné = po svadbe). */
  daysBefore: number;
  emoji: string;
};

export const PHASES: Phase[] = [
  { key: "12m", label: "12 a viac mesiacov pred", short: "12+ m", daysBefore: 365, emoji: "💍" },
  { key: "9m", label: "9 – 12 mesiacov pred", short: "9 m", daysBefore: 270, emoji: "🗓️" },
  { key: "6m", label: "6 – 9 mesiacov pred", short: "6 m", daysBefore: 180, emoji: "👗" },
  { key: "3m", label: "3 – 6 mesiacov pred", short: "3 m", daysBefore: 90, emoji: "💌" },
  { key: "1m", label: "1 – 3 mesiace pred", short: "1 m", daysBefore: 30, emoji: "🎶" },
  { key: "2w", label: "Posledný mesiac", short: "2 t", daysBefore: 7, emoji: "📋" },
  { key: "week", label: "Posledný týždeň", short: "týž.", daysBefore: 1, emoji: "💅" },
  { key: "day", label: "Deň D", short: "Deň D", daysBefore: 0, emoji: "💒" },
  { key: "after", label: "Po svadbe", short: "Po", daysBefore: -30, emoji: "🌴" },
];

export const PHASE_BY_KEY = Object.fromEntries(PHASES.map((p) => [p.key, p])) as Record<PhaseKey, Phase>;

export function isPhase(v: unknown): v is PhaseKey {
  return typeof v === "string" && Object.hasOwn(PHASE_BY_KEY, v);
}

export type CategoryKey = "venue" | "food" | "attire" | "photo" | "music" | "guests" | "decor" | "paper" | "travel" | "other";

export type ChecklistCategory = {
  key: CategoryKey;
  label: string;
  emoji: string;
  /** Statické Tailwind triedy (dynamicky zložené by build vyhodil). */
  chip: string;
  bar: string;
  glow: string;
};

export const CATEGORIES: ChecklistCategory[] = [
  { key: "venue", label: "Miesto a obrad", emoji: "🏛️", chip: "bg-sky-100 text-sky-800 border-sky-200", bar: "from-sky-400 to-sky-600", glow: "shadow-sky-500/20" },
  { key: "food", label: "Jedlo a torta", emoji: "🍰", chip: "bg-orange-100 text-orange-800 border-orange-200", bar: "from-orange-300 to-orange-500", glow: "shadow-orange-500/20" },
  { key: "attire", label: "Oblečenie a krása", emoji: "👗", chip: "bg-rose-100 text-rose-800 border-rose-200", bar: "from-rose-300 to-rose-500", glow: "shadow-rose-500/20" },
  { key: "photo", label: "Foto a video", emoji: "📸", chip: "bg-indigo-100 text-indigo-800 border-indigo-200", bar: "from-indigo-300 to-indigo-500", glow: "shadow-indigo-500/20" },
  { key: "music", label: "Hudba a zábava", emoji: "🎶", chip: "bg-purple-100 text-purple-800 border-purple-200", bar: "from-purple-300 to-purple-500", glow: "shadow-purple-500/20" },
  { key: "guests", label: "Hostia a pozvánky", emoji: "💌", chip: "bg-pink-100 text-pink-800 border-pink-200", bar: "from-pink-300 to-pink-500", glow: "shadow-pink-500/20" },
  { key: "decor", label: "Výzdoba a kvety", emoji: "💐", chip: "bg-emerald-100 text-emerald-800 border-emerald-200", bar: "from-emerald-300 to-emerald-500", glow: "shadow-emerald-500/20" },
  { key: "paper", label: "Úrady a papiere", emoji: "📜", chip: "bg-amber-100 text-amber-800 border-amber-200", bar: "from-amber-300 to-amber-500", glow: "shadow-amber-500/20" },
  { key: "travel", label: "Svadobná cesta", emoji: "✈️", chip: "bg-teal-100 text-teal-800 border-teal-200", bar: "from-teal-300 to-teal-500", glow: "shadow-teal-500/20" },
  { key: "other", label: "Ostatné", emoji: "✨", chip: "bg-slate-100 text-slate-700 border-slate-200", bar: "from-slate-300 to-slate-500", glow: "shadow-slate-500/20" },
];

export const CATEGORY_BY_KEY = Object.fromEntries(CATEGORIES.map((c) => [c.key, c])) as Record<CategoryKey, ChecklistCategory>;

export function isChecklistCategory(v: unknown): v is CategoryKey {
  return typeof v === "string" && Object.hasOwn(CATEGORY_BY_KEY, v);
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

export function isIsoDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  return isoFromDayNumber(dayNumber(v)) === v;
}

/** Termín úlohy: vlastný dátum, inak dátum svadby mínus odporúčanie fázy. */
export function taskDeadline(task: { dueDate: string | null; phase: string }, weddingDate: string | null): string | null {
  if (task.dueDate) return task.dueDate;
  if (!weddingDate || !isPhase(task.phase)) return null;
  return isoFromDayNumber(dayNumber(weddingDate) - PHASE_BY_KEY[task.phase].daysBefore);
}

/** Fáza, v ktorej sa pár práve nachádza (podľa dnešného dňa). */
export function currentPhase(weddingDate: string | null, today: string): PhaseKey | null {
  if (!weddingDate) return null;
  const left = dayNumber(weddingDate) - dayNumber(today);
  if (left < 0) return "after";
  if (left === 0) return "day";
  // Prvá fáza, ktorej termín ešte nenastal.
  const upcoming = PHASES.filter((p) => p.daysBefore > 0).find((p) => p.daysBefore <= left);
  return upcoming?.key ?? "week";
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
  phase: PhaseKey;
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
