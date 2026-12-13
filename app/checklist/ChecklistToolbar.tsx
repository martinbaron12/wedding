"use client";

import { ASSIGNEES, PRIORITIES, categoryOf, type AssigneeKey, type ChecklistCategory, type PriorityKey } from "@/app/lib/checklist";

/* ---------- typy a konštanty filtrov ---------- */

export type StatusTab = "all" | "todo" | "progress" | "done";
export type DueFilter = "any" | "overdue" | "week" | "month" | "quarter" | "later" | "none";
export type ExtraFilter = "any" | "money" | "nomoney" | "link" | "notes" | "subtasks";
export type Sort = "deadline" | "priority" | "status" | "category" | "assignee" | "title" | "created" | "newest";

export type Filters = {
  status: StatusTab;
  query: string;
  due: DueFilter;
  prio: "any" | PriorityKey;
  who: "any" | AssigneeKey;
  cat: "any" | string;
  extra: ExtraFilter;
};

export const NO_FILTERS: Filters = { status: "all", query: "", due: "any", prio: "any", who: "any", cat: "any", extra: "any" };

export const SORTS: { key: Sort; label: string }[] = [
  { key: "deadline", label: "Deadline" },
  { key: "priority", label: "Urgencia" },
  { key: "status", label: "Stav" },
  { key: "category", label: "Kategória" },
  { key: "assignee", label: "Kto to rieši" },
  { key: "title", label: "Názov A–Z" },
  { key: "created", label: "Najstaršie" },
  { key: "newest", label: "Najnovšie" },
];

const STATUS_TABS: { key: StatusTab; label: string; emoji: string }[] = [
  { key: "all", label: "Všetko", emoji: "" },
  { key: "todo", label: "Nezačaté", emoji: "○" },
  { key: "progress", label: "V procese", emoji: "◐" },
  { key: "done", label: "Hotové", emoji: "✓" },
];

export const DUE_LABELS: Record<Exclude<DueFilter, "any">, string> = {
  overdue: "⏰ Po termíne",
  week: "Do 7 dní",
  month: "Do 30 dní",
  quarter: "Do 3 mesiacov",
  later: "Neskôr",
  none: "Bez deadlinu",
};

export const EXTRA_LABELS: Record<Exclude<ExtraFilter, "any">, string> = {
  money: "💰 S výdavkom",
  nomoney: "Bez výdavku",
  link: "🔗 S odkazom",
  notes: "📝 S poznámkou",
  subtasks: "☑️ Nedokončené podúlohy",
};

/** Koľko filtrov z panela je zapnutých (stav a hľadanie sa nerátajú — sú vidieť stále). */
export function panelCount(f: Filters): number {
  return [f.due !== "any", f.prio !== "any", f.who !== "any", f.cat !== "any", f.extra !== "any"].filter(Boolean).length;
}

/* ---------- panel ---------- */

type Props = {
  filters: Filters;
  onChange: (patch: Partial<Filters>) => void;
  counts: Record<StatusTab, number> & { overdue: number };
  categories: ChecklistCategory[];
  sort: Sort;
  onSort: (s: Sort) => void;
  panelOpen: boolean;
  onTogglePanel: () => void;
  onManageCategories: () => void;
  onNew: () => void;
  selecting: boolean;
  onToggleSelect: () => void;
};

const control = "h-10 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-300";

export default function ChecklistToolbar({ filters: f, onChange, counts, categories, sort, onSort, panelOpen, onTogglePanel, onManageCategories, onNew, selecting, onToggleSelect }: Props) {
  const active = panelCount(f);
  const chipsShown = active > 0 || f.query.trim() !== "";

  return (
    <div className="sticky top-2 z-30 mt-6 mb-4 rounded-2xl bg-white/85 backdrop-blur-xl border border-white shadow-lg shadow-brand-900/5 p-2.5 sm:p-3 grid grid-cols-[minmax(0,1fr)] gap-2.5">
      {/* 1. hľadanie a akcie */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[12rem]">
          <span aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
            ⌕
          </span>
          <input
            value={f.query}
            onChange={(e) => onChange({ query: e.target.value })}
            placeholder="Hľadať v úlohách a poznámkach…"
            aria-label="Hľadať"
            className={`${control} w-full pl-8 pr-8`}
          />
          {f.query && (
            <button
              onClick={() => onChange({ query: "" })}
              aria-label="Vymazať hľadanie"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              ✕
            </button>
          )}
        </div>

        <button
          onClick={onTogglePanel}
          aria-expanded={panelOpen}
          className={`h-10 shrink-0 inline-flex items-center gap-1.5 px-3.5 rounded-xl border text-sm font-medium transition-colors ${
            panelOpen || active ? "border-brand-400 bg-brand-50 text-brand-800" : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-700"
          }`}
        >
          <svg viewBox="0 0 20 20" className="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M3 5h14M6 10h8M8.5 15h3" />
          </svg>
          Filtre
          {active > 0 && <span className="min-w-5 h-5 px-1 rounded-full bg-brand-600 text-white text-[11px] leading-5 text-center">{active}</span>}
        </button>

        <label className="relative shrink-0">
          <span className="sr-only">Zoradiť</span>
          <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
            Zoradiť:
          </span>
          <select value={sort} onChange={(e) => onSort(e.target.value as Sort)} className={`${control} pl-[4.25rem] pr-2 font-medium`}>
            {SORTS.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
        </label>

        <button
          onClick={onToggleSelect}
          aria-pressed={selecting}
          title="Označiť viac úloh naraz"
          className={`h-10 shrink-0 inline-flex items-center gap-1.5 px-3 rounded-xl border text-sm transition-colors ${
            selecting ? "border-brand-500 bg-brand-600 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-700"
          }`}
        >
          ☑<span className="hidden sm:inline">{selecting ? "Ukončiť" : "Označiť"}</span>
        </button>

        <button onClick={onManageCategories} title="Spravovať kategórie" className={`${control} shrink-0 px-3 hover:border-brand-300 hover:text-brand-700`}>
          🏷️<span className="hidden sm:inline ml-1">Kategórie</span>
        </button>

        <button
          onClick={onNew}
          className="h-10 flex-1 sm:flex-none shrink-0 inline-flex items-center justify-center gap-1 px-4 rounded-xl bg-gradient-to-r from-brand-500 to-brand-700 text-white text-sm font-semibold shadow-md shadow-brand-600/30 hover:shadow-lg hover:-translate-y-px active:translate-y-0 transition-all"
        >
          <span aria-hidden="true" className="text-base leading-none">
            +
          </span>
          Úloha
        </button>
      </div>

      {/* 2. stav */}
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Stav úloh" className="grid grid-cols-4 w-full sm:w-auto sm:flex gap-1 rounded-xl bg-slate-100 p-1">
          {STATUS_TABS.map((s) => {
            const on = f.status === s.key;
            return (
              <button
                key={s.key}
                role="tab"
                aria-selected={on}
                onClick={() => onChange({ status: s.key })}
                className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1 sm:px-3 py-1.5 rounded-lg text-[13px] sm:text-sm whitespace-nowrap transition-all ${
                  on ? "bg-white shadow-sm text-brand-800 font-semibold" : "text-slate-500 hover:text-brand-700"
                }`}
              >
                {s.emoji && <span aria-hidden="true" className="hidden sm:inline">{s.emoji}</span>}
                {s.label}
                <span className={`text-xs tabular-nums ${on ? "text-brand-500" : "text-slate-400"}`}>{counts[s.key]}</span>
              </button>
            );
          })}
        </div>
        {counts.overdue > 0 && (
          <button
            onClick={() => onChange({ due: f.due === "overdue" ? "any" : "overdue", status: f.status === "done" ? "all" : f.status })}
            aria-pressed={f.due === "overdue"}
            className={`sm:ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold border transition-colors ${
              f.due === "overdue" ? "bg-rose-500 border-rose-500 text-white" : "bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100"
            }`}
          >
            ⏰ {counts.overdue} po termíne
          </button>
        )}
      </div>

      {/* 3. filtre */}
      {panelOpen && (
        <div className="cl-in grid gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
          <Group label="Termín">
            {(Object.keys(DUE_LABELS) as Exclude<DueFilter, "any">[]).map((k) => (
              <Chip key={k} on={f.due === k} onClick={() => onChange({ due: f.due === k ? "any" : k })}>
                {DUE_LABELS[k]}
              </Chip>
            ))}
          </Group>
          <Group label="Urgencia">
            {PRIORITIES.map((p) => (
              <Chip key={p.key || "none"} on={f.prio === p.key} onClick={() => onChange({ prio: f.prio === p.key ? "any" : p.key })}>
                {p.key ? `${p.emoji} ${p.label}` : "Bez urgencie"}
              </Chip>
            ))}
          </Group>
          <Group label="Kto to rieši">
            {[...ASSIGNEES.filter((a) => a.key), ASSIGNEES[0]].map((a) => (
              <Chip key={a.key || "none"} on={f.who === a.key} onClick={() => onChange({ who: f.who === a.key ? "any" : a.key })}>
                {a.key ? `${a.emoji} ${a.label}` : "Nikto"}
              </Chip>
            ))}
          </Group>
          <Group label="Kategória">
            {categories.map((c) => (
              <Chip key={c.key} on={f.cat === c.key} onClick={() => onChange({ cat: f.cat === c.key ? "any" : c.key })}>
                {c.emoji} {c.label}
              </Chip>
            ))}
          </Group>
          <Group label="Ďalšie">
            {(Object.keys(EXTRA_LABELS) as Exclude<ExtraFilter, "any">[]).map((k) => (
              <Chip key={k} on={f.extra === k} onClick={() => onChange({ extra: f.extra === k ? "any" : k })}>
                {EXTRA_LABELS[k]}
              </Chip>
            ))}
          </Group>
        </div>
      )}

      {/* 4. čo práve filtrujem */}
      {chipsShown && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <span className="mr-0.5">Filtrujete:</span>
          {f.query.trim() && <Active onClear={() => onChange({ query: "" })}>„{f.query.trim()}“</Active>}
          {f.due !== "any" && <Active onClear={() => onChange({ due: "any" })}>{DUE_LABELS[f.due]}</Active>}
          {f.prio !== "any" && (
            <Active onClear={() => onChange({ prio: "any" })}>
              {f.prio ? `${PRIORITIES.find((p) => p.key === f.prio)?.emoji} ${PRIORITIES.find((p) => p.key === f.prio)?.label}` : "Bez urgencie"}
            </Active>
          )}
          {f.who !== "any" && (
            <Active onClear={() => onChange({ who: "any" })}>
              {f.who ? `${ASSIGNEES.find((a) => a.key === f.who)?.emoji} ${ASSIGNEES.find((a) => a.key === f.who)?.label}` : "Nikto to nerieši"}
            </Active>
          )}
          {f.cat !== "any" && (
            <Active onClear={() => onChange({ cat: "any" })}>
              {categoryOf(categories, f.cat).emoji} {categoryOf(categories, f.cat).label}
            </Active>
          )}
          {f.extra !== "any" && <Active onClear={() => onChange({ extra: "any" })}>{EXTRA_LABELS[f.extra]}</Active>}
          <button onClick={() => onChange({ ...NO_FILTERS, status: f.status })} className="ml-1 font-semibold text-brand-700 hover:underline">
            Zrušiť filtre
          </button>
        </div>
      )}
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid sm:grid-cols-[6.5rem_1fr] items-start gap-1.5 sm:gap-3">
      <span className="pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`px-2.5 py-1 rounded-full text-[13px] border transition-all ${
        on ? "bg-brand-600 border-brand-600 text-white shadow-sm shadow-brand-600/30" : "bg-white border-slate-200 text-slate-600 hover:border-brand-300 hover:text-brand-700"
      }`}
    >
      {children}
    </button>
  );
}

function Active({ onClear, children }: { onClear: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClear} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-50 border border-brand-200 text-brand-800 hover:bg-brand-100">
      {children} <span aria-hidden="true">✕</span>
    </button>
  );
}
