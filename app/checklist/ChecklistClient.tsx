"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";

import { createBudgetItem, updateBudgetItem } from "@/app/actions/budget";
import { addTemplateTasks, createTask, deleteTask, removeTemplateTasks, savePhases, setWeddingDate, updateTask, type TaskPatch } from "@/app/actions/checklist";
import { formatMoney, itemCost } from "@/app/lib/budget";
import {
  ASSIGNEES,
  CATEGORIES,
  CATEGORY_BY_KEY,
  TEMPLATE_TASKS,
  currentPhase,
  dayNumber,
  formatDate,
  isoFromDayNumber,
  defaultPhaseFor,
  phaseShortLabel,
  plural,
  taskDeadline,
  type AssigneeKey,
  type CategoryKey,
  type Phase,
  type PhaseKey,
} from "@/app/lib/checklist";
import type { BudgetItem, ChecklistTask } from "@/db/schema";

import { celebrate, confetti } from "./confetti";
import RemoveTemplate from "./RemoveTemplate";
import DateInput from "@/app/components/DateInput";

import PhaseEditor from "./PhaseEditor";
import PhaseIconPicker from "./PhaseIconPicker";
import TaskDrawer from "./TaskDrawer";
import TaskRow from "./TaskRow";

type Props = {
  initialTasks: ChecklistTask[];
  initialBudget: BudgetItem[];
  initialWeddingDate: string | null;
  initialPhases: Phase[];
  suggestedDate: string | null;
  today: string;
  initialOpenId: number | null;
  budgetTotal: number | null;
};

type View = "timeline" | "categories";
type Filter = "all" | "open" | "overdue" | "soon" | "starred" | "done";

const FILTERS: { key: Filter; label: string; emoji: string }[] = [
  { key: "all", label: "Všetko", emoji: "" },
  { key: "open", label: "Na riešenie", emoji: "○" },
  { key: "overdue", label: "Po termíne", emoji: "⏰" },
  { key: "soon", label: "Najbližších 30 dní", emoji: "📅" },
  { key: "starred", label: "Prioritné", emoji: "★" },
  { key: "done", label: "Hotové", emoji: "✓" },
];

function message(pct: number, total: number): string {
  if (total === 0) return "Začnite plánovať — odporúčaný plán máte na jedno kliknutie.";
  if (pct === 0) return "Každá veľká svadba začína prvým odškrtnutím ✨";
  if (pct < 25) return "Dobrý štart! Držte tempo.";
  if (pct < 50) return "Ide vám to — už takmer polovica 💪";
  if (pct < 75) return "Viac ako polovica je za vami 🎉";
  if (pct < 100) return "Finišujete! Už len pár drobností.";
  return "Všetko hotové. Teraz si to užite 💍";
}

export default function ChecklistClient({ initialTasks, initialBudget, initialWeddingDate, initialPhases, suggestedDate, today, initialOpenId, budgetTotal }: Props) {
  const [tasks, setTasks] = useState(initialTasks);
  const [budget, setBudget] = useState(initialBudget);
  const [weddingDate, setDate] = useState(initialWeddingDate);
  const [phases, setPhases] = useState<Phase[]>(initialPhases);
  const [editingPhases, setEditingPhases] = useState(false);
  const [view, setView] = useState<View>("timeline");
  const [filter, setFilter] = useState<Filter>("all");
  const [who, setWho] = useState<AssigneeKey | "any">("any");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<number | null>(initialOpenId);
  const [focusTitle, setFocusTitle] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: "ok" | "err" } | null>(null);
  const [seeding, setSeeding] = useState(false);
  /** Práve odškrtnuté úlohy chvíľu ostanú na mieste, až potom sa presunú medzi hotové. */
  const [settling, setSettling] = useState<Set<number>>(() => new Set());
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const todayN = dayNumber(today);
  const nowPhase = currentPhase(weddingDate, today, phases);

  const showToast = useCallback((text: string, tone: "ok" | "err" = "ok") => {
    clearTimeout(toastTimer.current);
    setToast({ text, tone });
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const fail = useCallback((e: unknown) => showToast(e instanceof Error ? e.message : "Niečo sa pokazilo.", "err"), [showToast]);

  /** Uloží fázy; úlohy zo zmazaných fáz server presunie a vráti. */
  const applyPhases = async (next: Phase[]): Promise<boolean> => {
    const prev = phases;
    setPhases(next);
    try {
      const res = await savePhases(next);
      setPhases(res.phases);
      setTasks(res.tasks);
      return true;
    } catch (e) {
      setPhases(prev);
      fail(e);
      return false;
    }
  };
  const closePhaseEditor = useCallback(() => setEditingPhases(false), []);
  const pickIcon = (key: string, emoji: string) => applyPhases(phases.map((p) => (p.key === key ? { ...p, emoji } : p)));

  /* ---------- odvodené dáta ---------- */

  const deadlineOf = useCallback((t: ChecklistTask) => taskDeadline(t, weddingDate, phases), [weddingDate, phases]);
  const isOverdue = useCallback(
    (t: ChecklistTask) => {
      const d = deadlineOf(t);
      return !t.done && d !== null && dayNumber(d) < todayN;
    },
    [deadlineOf, todayN],
  );

  const stats = useMemo(() => {
    const done = tasks.filter((t) => t.done).length;
    const overdue = tasks.filter(isOverdue).length;
    const soon = tasks.filter((t) => {
      const d = deadlineOf(t);
      return !t.done && d !== null && dayNumber(d) >= todayN && dayNumber(d) - todayN <= 30;
    }).length;
    const starred = tasks.filter((t) => t.starred && !t.done).length;
    return { total: tasks.length, done, overdue, soon, starred, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
  }, [tasks, isOverdue, deadlineOf, todayN]);

  const matches = useCallback(
    (t: ChecklistTask) => {
      const q = query.trim().toLowerCase();
      if (q && !t.title.toLowerCase().includes(q) && !t.notes.toLowerCase().includes(q)) return false;
      // „Spolu“ patrí aj neveste, aj ženíchovi.
      if (who !== "any" && t.assignee !== who && !((who === "bride" || who === "groom") && t.assignee === "both")) return false;
      const done = t.done && !settling.has(t.id);
      switch (filter) {
        case "open":
          return !done;
        case "done":
          return t.done;
        case "overdue": {
          const d = deadlineOf(t);
          return !done && d !== null && dayNumber(d) < todayN;
        }
        case "starred":
          return t.starred;
        case "soon": {
          const d = deadlineOf(t);
          return !done && d !== null && dayNumber(d) - todayN <= 30;
        }
        default:
          return true;
      }
    },
    [query, who, filter, settling, deadlineOf, todayN],
  );

  const sortTasks = useCallback(
    (list: ChecklistTask[]) =>
      [...list].sort((a, b) => {
        const ad = a.done && !settling.has(a.id);
        const bd = b.done && !settling.has(b.id);
        if (ad !== bd) return ad ? 1 : -1;
        if (!ad && a.starred !== b.starred) return a.starred ? -1 : 1;
        return a.orderIndex - b.orderIndex || a.id - b.id;
      }),
    [settling],
  );

  const templateCount = useMemo(() => {
    const titles = new Set(TEMPLATE_TASKS.map((t) => t.title.toLowerCase()));
    return tasks.filter((t) => titles.has(t.title.toLowerCase())).length;
  }, [tasks]);

  /** Výdavky z rozpočtu podľa úlohy. */
  const expensesByTask = useMemo(() => {
    const m = new Map<number, BudgetItem[]>();
    for (const i of budget) if (i.taskId !== null) m.set(i.taskId, [...(m.get(i.taskId) ?? []), i]);
    return m;
  }, [budget]);

  const filtering = filter !== "all" || who !== "any" || query.trim() !== "";

  /* ---------- zmeny ---------- */

  const patchTask = useCallback(
    async (id: number, patch: TaskPatch) => {
      const before = tasks.find((t) => t.id === id);
      if (!before) return;
      setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)));
      try {
        await updateTask(id, patch);
      } catch (e) {
        setTasks((ts) => ts.map((t) => (t.id === id ? before : t)));
        fail(e);
      }
    },
    [tasks, fail],
  );

  const toggle = useCallback(
    (task: ChecklistTask, origin?: HTMLElement | null) => {
      const done = !task.done;
      if (done) {
        const r = origin?.getBoundingClientRect();
        if (r) confetti(r.left + r.width / 2, r.top + r.height / 2, { count: 34, power: 8 });
        setSettling((s) => new Set(s).add(task.id));
        setTimeout(
          () =>
            setSettling((s) => {
              const n = new Set(s);
              n.delete(task.id);
              return n;
            }),
          1100,
        );

        const next = tasks.map((t) => (t.id === task.id ? { ...t, done: true } : t));
        if (next.every((t) => t.done)) {
          setTimeout(() => {
            celebrate();
            showToast("Všetko hotové! Ste pripravení na veľký deň 💍");
          }, 250);
        } else {
          const inPhase = next.filter((t) => t.phase === task.phase);
          if (inPhase.length > 1 && inPhase.every((t) => t.done)) {
            setTimeout(() => {
              celebrate();
              showToast(`🎉 Fáza „${phases.find((p) => p.key === task.phase)?.label ?? task.phase}“ je hotová!`);
            }, 250);
          }
        }
      }
      void patchTask(task.id, { done });
    },
    [tasks, phases, patchTask, showToast],
  );

  const remove = useCallback(
    async (id: number) => {
      const before = tasks;
      setTasks((ts) => ts.filter((t) => t.id !== id));
      setBudget((b) => b.map((i) => (i.taskId === id ? { ...i, taskId: null } : i)));
      setOpenId(null);
      try {
        await deleteTask(id);
        showToast("Úloha zmazaná.");
      } catch (e) {
        setTasks(before);
        fail(e);
      }
    },
    [tasks, fail, showToast],
  );

  const add = useCallback(
    async (title: string, phase: PhaseKey, category: CategoryKey, open = false) => {
      try {
        const row = await createTask({ title, phase, category, assignee: who === "any" ? "" : who });
        setTasks((ts) => [...ts, row]);
        if (open) {
          setFocusTitle(true);
          setOpenId(row.id);
        }
        return true;
      } catch (e) {
        fail(e);
        return false;
      }
    },
    [who, fail],
  );

  const seed = async () => {
    setSeeding(true);
    try {
      const before = tasks.length;
      const rows = await addTemplateTasks();
      setTasks(rows);
      const added = rows.length - before;
      showToast(added ? `Pridaných ${added} ${plural(added, "úloha", "úlohy", "úloh")} z odporúčaného plánu ✨` : "Odporúčaný plán už máte celý.");
      if (added) confetti(window.innerWidth / 2, window.innerHeight / 3, { count: 70, power: 12 });
    } catch (e) {
      fail(e);
    } finally {
      setSeeding(false);
    }
  };

  const saveDate = async (date: string | null) => {
    const prev = weddingDate;
    setDate(date);
    try {
      await setWeddingDate(date);
    } catch (e) {
      setDate(prev);
      fail(e);
    }
  };

  const jumpTo = (key: PhaseKey) => {
    setView("timeline");
    requestAnimationFrame(() => document.getElementById(`phase-${key}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const openTask = tasks.find((t) => t.id === openId) ?? null;

  /* ---------- render ---------- */

  const rowProps = (t: ChecklistTask) => ({
    task: t,
    deadline: deadlineOf(t),
    today,
    overdue: isOverdue(t),
    settling: settling.has(t.id),
    money: (() => {
      const list = expensesByTask.get(t.id);
      return list?.length ? formatMoney(list.reduce((a, i) => a + itemCost(i), 0)) : null;
    })(),
    onToggle: toggle,
    onStar: () => patchTask(t.id, { starred: !t.starred }),
    onOpen: () => {
      setFocusTitle(false);
      setOpenId(t.id);
    },
  });

  return (
    <>
      <Hero
        stats={stats}
        weddingDate={weddingDate}
        suggestedDate={suggestedDate}
        today={today}
        onDate={saveDate}
      />

      <BudgetStrip items={budget} total={budgetTotal} />

      <Journey tasks={tasks} phases={phases} onIcon={pickIcon} onEdit={() => setEditingPhases(true)} nowPhase={nowPhase} isOverdue={isOverdue} onJump={jumpTo} />

      {tasks.length === 0 ? (
        <EmptyState seeding={seeding} onSeed={seed} onBlank={() => add("Moja prvá úloha", nowPhase ?? "12m", "other", true)} />
      ) : (
        <>
          {/* Panel nástrojov — lepí sa pri scrollovaní */}
          <div className="sticky top-2 z-30 mt-6 mb-5 rounded-2xl bg-white/80 backdrop-blur-xl border border-white shadow-lg shadow-brand-900/5 p-2 sm:p-2.5 flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl bg-brand-50 p-1" role="tablist" aria-label="Zobrazenie">
              {(
                [
                  ["timeline", "Časová os", "🗓️"],
                  ["categories", "Kategórie", "🗂️"],
                ] as const
              ).map(([key, label, icon]) => (
                <button
                  key={key}
                  role="tab"
                  aria-selected={view === key}
                  onClick={() => setView(key)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    view === key ? "bg-white text-brand-800 shadow-sm" : "text-slate-500 hover:text-brand-700"
                  }`}
                >
                  <span aria-hidden="true" className="mr-1">
                    {icon}
                  </span>
                  {label}
                </button>
              ))}
            </div>

            <div className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-w-full">
              {FILTERS.map((f) => {
                const n =
                  f.key === "overdue" ? stats.overdue : f.key === "soon" ? stats.soon : f.key === "starred" ? stats.starred : f.key === "done" ? stats.done : f.key === "open" ? stats.total - stats.done : stats.total;
                const active = filter === f.key;
                const alert = f.key === "overdue" && n > 0;
                return (
                  <button
                    key={f.key}
                    onClick={() => setFilter(f.key)}
                    aria-pressed={active}
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-all ${
                      active
                        ? alert
                          ? "bg-rose-500 border-rose-500 text-white shadow-md shadow-rose-500/30"
                          : "bg-brand-600 border-brand-600 text-white shadow-md shadow-brand-600/25"
                        : alert
                          ? "bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100"
                          : "bg-white border-slate-200 text-slate-600 hover:border-brand-300 hover:text-brand-700"
                    }`}
                  >
                    {f.emoji && <span aria-hidden="true">{f.emoji}</span>}
                    {f.label}
                    <span className={`text-xs tabular-nums ${active ? "text-white/80" : "text-slate-400"}`}>{n}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 ml-auto w-full lg:w-auto">
              <select
                value={who}
                onChange={(e) => setWho(e.target.value as AssigneeKey | "any")}
                aria-label="Kto úlohu rieši"
                className="h-9 rounded-xl border border-slate-200 bg-white px-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-300"
              >
                <option value="any">👥 Všetci</option>
                {ASSIGNEES.filter((a) => a.key).map((a) => (
                  <option key={a.key} value={a.key}>
                    {a.emoji} {a.label}
                  </option>
                ))}
                <option value="">· Nepriradené</option>
              </select>
              <div className="relative flex-1 lg:w-52">
                <span aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">
                  ⌕
                </span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Hľadať…"
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300"
                />
              </div>
              <button
                onClick={() => add("Nová úloha", nowPhase ?? defaultPhaseFor(phases), "other", true)}
                className="h-9 shrink-0 inline-flex items-center gap-1 px-3.5 rounded-xl bg-gradient-to-r from-brand-500 to-brand-700 text-white text-sm font-semibold shadow-md shadow-brand-600/30 hover:shadow-lg hover:-translate-y-px active:translate-y-0 transition-all"
              >
                <span aria-hidden="true" className="text-base leading-none">
                  +
                </span>
                Úloha
              </button>
            </div>
          </div>

          {view === "timeline" ? (
            <div className="relative">
              {/* zvislá čiara časovej osi */}
              <div aria-hidden="true" className="absolute left-[1.35rem] top-4 bottom-4 w-px bg-gradient-to-b from-brand-300 via-brand-200 to-transparent hidden sm:block" />
              <div className="grid gap-6">
                {phases.map((phase) => {
                  const all = tasks.filter((t) => t.phase === phase.key);
                  const list = sortTasks(all.filter(matches));
                  if (filtering && list.length === 0) return null;
                  const done = all.filter((t) => t.done).length;
                  const pct = all.length ? Math.round((done / all.length) * 100) : 0;
                  const complete = all.length > 0 && done === all.length;
                  const isNow = nowPhase === phase.key;
                  const due = weddingDate ? isoFromDayNumber(dayNumber(weddingDate) - phase.daysBefore) : null;
                  return (
                    <section key={phase.key} id={`phase-${phase.key}`} className="scroll-mt-28 sm:pl-14 relative">
                      <PhaseIconPicker
                        icon={phase.emoji}
                        phaseLabel={phase.label}
                        onPick={(v) => pickIcon(phase.key, v)}
                        wrapperClassName="hidden! sm:flex! absolute left-0 top-1 z-10"
                        className={`relative flex w-11 h-11 rounded-full items-center justify-center text-xl border-2 shadow-md transition-all hover:scale-110 ${
                          complete
                            ? "bg-gradient-to-br from-emerald-300 to-emerald-500 border-white shadow-emerald-500/30"
                            : isNow
                              ? "bg-white border-brand-500 shadow-brand-500/30"
                              : "bg-white/90 border-white shadow-brand-900/10"
                        }`}
                      >
                        {isNow && !complete && <span aria-hidden="true" className="cl-ping absolute inset-0 rounded-full border-2 border-brand-400" />}
                        <span aria-hidden="true">{complete ? "✓" : phase.emoji}</span>
                      </PhaseIconPicker>

                      <div
                        className={`rounded-3xl border backdrop-blur-md p-4 sm:p-5 transition-shadow ${
                          isNow ? "bg-white/85 border-brand-200 shadow-xl shadow-brand-500/10 ring-1 ring-brand-200" : "bg-white/65 border-white/80 shadow-md shadow-brand-900/5"
                        }`}
                      >
                        <header className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-3">
                          <h2 className="font-serif text-2xl text-brand-900">
                            <PhaseIconPicker
                              icon={phase.emoji}
                              phaseLabel={phase.label}
                              onPick={(v) => pickIcon(phase.key, v)}
                              wrapperClassName="sm:hidden! mr-2 align-middle"
                              className="rounded-lg px-0.5 hover:bg-brand-50"
                            >
                              {phase.emoji}
                            </PhaseIconPicker>
                            {phase.label}
                          </h2>
                          {isNow && (
                            <span className="px-2 py-0.5 rounded-full bg-brand-600 text-white text-[11px] font-semibold uppercase tracking-wider">Práve teraz</span>
                          )}
                          {complete && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-semibold uppercase tracking-wider">
                              Hotovo ✓
                            </span>
                          )}
                          {due && (
                            <span className="text-xs text-slate-500">
                              {phase.daysBefore === 0 ? formatDate(due) : phase.daysBefore < 0 ? `do ${formatDate(due)}` : `ideálne do ${formatDate(due)}`}
                            </span>
                          )}
                          <span className="ml-auto flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                            {done}/{all.length}
                            <span className="relative w-24 h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                              <span
                                className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-out ${complete ? "bg-emerald-500" : "bg-gradient-to-r from-brand-400 to-brand-600"}`}
                                style={{ width: `${pct}%` }}
                              />
                            </span>
                          </span>
                        </header>

                        <ul className="grid gap-1.5">
                          {list.map((t) => (
                            <TaskRow key={t.id} {...rowProps(t)} />
                          ))}
                        </ul>
                        {!filtering && <QuickAdd placeholder="Pridať úlohu do tejto fázy…" onAdd={(title) => add(title, phase.key, "other")} />}
                      </div>
                    </section>
                  );
                })}
              </div>
              {filtering && !tasks.some(matches) && <NothingFound onReset={() => (setFilter("all"), setWho("any"), setQuery(""))} />}
            </div>
          ) : (
            <>
              <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
                {CATEGORIES.map((cat) => {
                  const all = tasks.filter((t) => (CATEGORY_BY_KEY[t.category as CategoryKey] ? t.category : "other") === cat.key);
                  const list = sortTasks(all.filter(matches));
                  if (list.length === 0 && (filtering || all.length === 0)) return null;
                  const done = all.filter((t) => t.done).length;
                  const pct = all.length ? Math.round((done / all.length) * 100) : 0;
                  return (
                    <section key={cat.key} className={`cl-in rounded-3xl bg-white/70 backdrop-blur-md border border-white/80 shadow-lg ${cat.glow} p-4`}>
                      <header className="flex items-center gap-3 mb-3">
                        <span className={`w-11 h-11 shrink-0 rounded-2xl border flex items-center justify-center text-xl ${cat.chip}`} aria-hidden="true">
                          {cat.emoji}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h2 className="font-serif text-lg text-brand-900 truncate">{cat.label}</h2>
                          <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                            <span className="relative flex-1 h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                              <span className={`absolute inset-y-0 left-0 rounded-full bg-gradient-to-r ${cat.bar} transition-[width] duration-700`} style={{ width: `${pct}%` }} />
                            </span>
                            {done}/{all.length}
                          </div>
                        </div>
                      </header>
                      <ul className="grid gap-1.5">
                        {list.map((t) => (
                          <TaskRow key={t.id} {...rowProps(t)} compact />
                        ))}
                      </ul>
                      {!filtering && <QuickAdd placeholder="Pridať…" onAdd={(title) => add(title, nowPhase ?? defaultPhaseFor(phases), cat.key)} />}
                    </section>
                  );
                })}
              </div>
              {filtering && !tasks.some(matches) && <NothingFound onReset={() => (setFilter("all"), setWho("any"), setQuery(""))} />}
            </>
          )}

          <div className="mt-10 flex flex-wrap items-center justify-center gap-3 text-sm text-slate-500">
            <button
              onClick={seed}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/70 border border-brand-100 hover:bg-white hover:text-brand-700 transition-colors disabled:opacity-60"
            >
              ✨ {seeding ? "Dopĺňam…" : "Doplniť chýbajúce úlohy z odporúčaného plánu"}
            </button>
            <RemoveTemplate
              count={templateCount}
              label="Zrušiť odporúčaný plán"
              question={`Zmazať ${templateCount} ${plural(templateCount, "úlohu", "úlohy", "úloh")} z odporúčaného plánu?`}
              note={`Zmažú sa aj hotové úlohy z plánu (premenované ostanú).${
                tasks.length > templateCount ? ` Vašich vlastných úloh (${tasks.length - templateCount}) sa to nedotkne.` : ""
              } Výdavky v rozpočte ostanú, len bez prepojenia. Plán sa dá kedykoľvek načítať znova.`}
              onConfirm={async () => {
                try {
                  const rows = await removeTemplateTasks();
                  const left = new Set(rows.map((t) => t.id));
                  setTasks(rows);
                  setBudget((b) => b.map((i) => (i.taskId !== null && !left.has(i.taskId) ? { ...i, taskId: null } : i)));
                  setOpenId(null);
                  showToast("Odporúčaný plán je preč.");
                } catch (e) {
                  fail(e);
                }
              }}
            />
          </div>
        </>
      )}

      {editingPhases && (
        <PhaseEditor
          phases={phases}
          counts={tasks.reduce((m, t) => m.set(t.phase, (m.get(t.phase) ?? 0) + 1), new Map<string, number>())}
          onClose={closePhaseEditor}
          onSave={async (next) => {
            const ok = await applyPhases(next);
            if (ok) showToast("Fázy uložené.");
            return ok;
          }}
        />
      )}
      {openTask && (
        <TaskDrawer
          phases={phases}
          key={openTask.id}
          task={openTask}
          deadline={deadlineOf(openTask)}
          weddingDate={weddingDate}
          today={today}
          autoFocusTitle={focusTitle}
          expenses={expensesByTask.get(openTask.id) ?? []}
          onAddExpense={async (title, planned) => {
            try {
              const row = await createBudgetItem({ title, planned, category: openTask.category as CategoryKey, taskId: openTask.id });
              setBudget((b) => [...b, row]);
              showToast("💰 Pridané do rozpočtu.");
              return true;
            } catch (e) {
              fail(e);
              return false;
            }
          }}
          onUnlinkExpense={async (id) => {
            const before = budget;
            setBudget((b) => b.map((i) => (i.id === id ? { ...i, taskId: null } : i)));
            try {
              await updateBudgetItem(id, { taskId: null });
            } catch (e) {
              setBudget(before);
              fail(e);
            }
          }}
          onPatch={(patch) => patchTask(openTask.id, patch)}
          onToggle={toggle}
          onDelete={() => remove(openTask.id)}
          onClose={() => setOpenId(null)}
        />
      )}

      {toast && (
        <div
          role="status"
          className={`cl-in fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] px-5 py-3 rounded-full shadow-2xl text-sm font-medium backdrop-blur-md ${
            toast.tone === "err" ? "bg-rose-600/95 text-white" : "bg-brand-900/90 text-white"
          }`}
        >
          {toast.text}
        </div>
      )}
    </>
  );
}

/* ---------- hlavička s progresom ---------- */

function Hero({
  stats,
  weddingDate,
  suggestedDate,
  today,
  onDate,
}: {
  stats: { total: number; done: number; overdue: number; soon: number; starred: number; pct: number };
  weddingDate: string | null;
  suggestedDate: string | null;
  today: string;
  onDate: (d: string | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const R = 52;
  const C = 2 * Math.PI * R;
  const left = weddingDate ? dayNumber(weddingDate) - dayNumber(today) : null;

  return (
    <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-700 via-brand-600 to-brand-500 text-white shadow-2xl shadow-brand-900/25 p-6 sm:p-8">
      {/* dekorácia */}
      <div aria-hidden="true" className="absolute -top-24 -right-16 w-72 h-72 rounded-full bg-white/10 blur-2xl" />
      <div aria-hidden="true" className="absolute -bottom-28 left-1/3 w-80 h-80 rounded-full bg-brand-300/25 blur-3xl" />
      <div aria-hidden="true" className="absolute top-6 right-8 text-6xl opacity-10 rotate-12 select-none">
        💍
      </div>

      <div className="relative grid gap-6 lg:grid-cols-[auto_1fr_auto] items-center">
        {/* kruh progresu */}
        <div className="relative w-36 h-36 mx-auto lg:mx-0">
          <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
            <defs>
              <linearGradient id="cl-ring" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#fde68a" />
              </linearGradient>
            </defs>
            <circle cx="60" cy="60" r={R} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="10" />
            <circle
              cx="60"
              cy="60"
              r={R}
              fill="none"
              stroke="url(#cl-ring)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - stats.pct / 100)}
              style={{ transition: "stroke-dashoffset 1s cubic-bezier(0.3, 1, 0.4, 1)" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-serif text-4xl leading-none tabular-nums">{stats.pct}%</span>
            <span className="mt-1 text-[11px] uppercase tracking-[0.2em] text-white/70">hotovo</span>
          </div>
        </div>

        {/* text a odpočet */}
        <div className="text-center lg:text-left">
          <p className="uppercase tracking-[0.35em] text-white/70 text-[11px] mb-2">Svadobný checklist</p>
          {left === null ? (
            <h1 className="font-serif text-3xl sm:text-4xl leading-tight">Kedy je veľký deň?</h1>
          ) : left > 0 ? (
            <h1 className="font-serif text-3xl sm:text-5xl leading-tight">
              <span className="tabular-nums">{left}</span> {plural(left, "deň", "dni", "dní")} <span className="italic text-white/80">do svadby</span>
            </h1>
          ) : left === 0 ? (
            <h1 className="font-serif text-3xl sm:text-5xl leading-tight">Dnes je ten deň! 💒</h1>
          ) : (
            <h1 className="font-serif text-3xl sm:text-4xl leading-tight">
              Novomanželia už {-left} {plural(-left, "deň", "dni", "dní")} 💛
            </h1>
          )}
          <p className="mt-2 text-white/85">{message(stats.pct, stats.total)}</p>

          <div className="mt-3 flex flex-wrap items-center justify-center lg:justify-start gap-2 text-sm">
            {weddingDate && !editing ? (
              <>
                <span className="px-3 py-1 rounded-full bg-white/15 border border-white/20">💒 {formatDate(weddingDate)}</span>
                {left !== null && left > 7 && (
                  <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-white/80">
                    ≈ {Math.round(left / 7)} {plural(Math.round(left / 7), "týždeň", "týždne", "týždňov")}
                  </span>
                )}
                <button onClick={() => setEditing(true)} className="px-2 py-1 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors">
                  zmeniť
                </button>
              </>
            ) : (
              <>
                {/* Kým sa v poli píše, ostane otvorené (aj keď sa dátum medzitým uloží). */}
                <DateInput
                  value={weddingDate}
                  onCommit={(v) => v && onDate(v)}
                  autoFocus={editing}
                  onFocus={() => setEditing(true)}
                  onBlur={() => setEditing(false)}
                  aria-label="Dátum svadby"
                  className="h-9 rounded-xl bg-white/95 text-slate-800 px-3 text-sm [color-scheme:light] focus:outline-none focus:ring-2 focus:ring-white"
                />
                {suggestedDate && !weddingDate && (
                  <button
                    onClick={() => onDate(suggestedDate)}
                    className="h-9 px-3 rounded-xl bg-white text-brand-800 font-semibold hover:bg-brand-50 transition-colors"
                  >
                    Použiť {formatDate(suggestedDate)} z odpočtu
                  </button>
                )}
                {editing && (
                  <button onClick={() => setEditing(false)} className="h-9 px-3 rounded-xl text-white/80 hover:bg-white/10">
                    Zrušiť
                  </button>
                )}
              </>
            )}
          </div>
          {!weddingDate && <p className="mt-2 text-xs text-white/70">Z dátumu svadby sa vypočítajú termíny všetkých úloh.</p>}
        </div>

        {/* štatistiky */}
        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:w-64">
          <Stat value={`${stats.done}/${stats.total}`} label="úloh hotových" />
          <Stat value={stats.overdue} label="po termíne" tone={stats.overdue ? "alert" : undefined} />
          <Stat value={stats.soon} label="do 30 dní" />
          <Stat value={stats.starred} label="prioritných ★" />
        </div>
      </div>
    </section>
  );
}

function Stat({ value, label, tone }: { value: number | string; label: string; tone?: "alert" }) {
  return (
    <div className={`relative overflow-hidden rounded-2xl px-3 py-2.5 border ${tone === "alert" ? "bg-rose-500/90 border-rose-300/50" : "bg-white/12 border-white/20"}`}>
      {tone === "alert" && <span aria-hidden="true" className="cl-shimmer absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent" />}
      <div className="relative font-serif text-2xl leading-none tabular-nums">{value}</div>
      <div className="relative mt-1 text-[11px] uppercase tracking-wider text-white/75">{label}</div>
    </div>
  );
}

/* ---------- cesta fázami ---------- */

function Journey({
  tasks,
  phases,
  nowPhase,
  isOverdue,
  onJump,
  onIcon,
  onEdit,
}: {
  tasks: ChecklistTask[];
  phases: Phase[];
  nowPhase: PhaseKey | null;
  isOverdue: (t: ChecklistTask) => boolean;
  onJump: (k: PhaseKey) => void;
  onIcon: (k: PhaseKey, emoji: string) => void;
  onEdit: () => void;
}) {
  return (
    <nav aria-label="Fázy" className="mt-5 rounded-3xl bg-white/60 backdrop-blur-md border border-white/80 shadow-md shadow-brand-900/5 px-3 py-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <ol className="flex w-full min-w-max items-start">
        {phases.map((p, i) => {
          const all = tasks.filter((t) => t.phase === p.key);
          const done = all.filter((t) => t.done).length;
          const pct = all.length ? (done / all.length) * 100 : 0;
          const late = all.some(isOverdue);
          const isNow = nowPhase === p.key;
          const complete = all.length > 0 && done === all.length;
          return (
            <li key={p.key} className={`flex items-start ${i > 0 ? "flex-1" : ""}`}>
              {i > 0 && <span aria-hidden="true" className="mt-6 flex-1 min-w-4 h-0.5 rounded-full bg-gradient-to-r from-brand-200 to-brand-300" />}
              <div className="flex flex-col items-center gap-1.5 w-16 sm:w-20">
                <PhaseIconPicker
                  icon={p.emoji}
                  phaseLabel={p.label}
                  onPick={(v) => onIcon(p.key, v)}
                  title={`${p.label} — klikni a zmeň ikonku`}
                  className="group relative block w-12 h-12 rounded-full p-[3px] transition-transform hover:scale-110"
                  footer={(close) => (
                    <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          close();
                          onJump(p.key);
                        }}
                        className="px-2 py-1 rounded-lg text-brand-700 hover:bg-brand-50"
                      >
                        Prejsť na fázu ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          close();
                          onEdit();
                        }}
                        className="px-2 py-1 rounded-lg text-slate-500 hover:bg-slate-100"
                      >
                        ✎ Upraviť fázy
                      </button>
                    </div>
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full"
                    style={{
                      background: complete
                        ? "linear-gradient(135deg, #6ee7b7, #10b981)"
                        : `conic-gradient(var(--color-brand-500) ${pct * 3.6}deg, color-mix(in oklab, var(--color-brand-200) 60%, white) 0)`,
                    }}
                  />
                  {isNow && <span aria-hidden="true" className="cl-ping absolute -inset-1 rounded-full border-2 border-brand-400" />}
                  <span className={`relative w-full h-full rounded-full flex items-center justify-center text-lg ${isNow ? "bg-brand-50" : "bg-white"}`}>{p.emoji}</span>
                  {complete && (
                    <span aria-label="hotová" className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white text-white text-[9px] leading-none flex items-center justify-center">
                      ✓
                    </span>
                  )}
                  {late && <span aria-label="má úlohy po termíne" className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-white" />}
                </PhaseIconPicker>
                <button
                  type="button"
                  onClick={() => onJump(p.key)}
                  title={p.label}
                  className={`text-[11px] leading-tight text-center rounded-md px-1 hover:text-brand-700 ${isNow ? "font-semibold text-brand-800" : "text-slate-500"}`}
                >
                  {phaseShortLabel(p)}
                  <span className="block text-[10px] text-slate-400 tabular-nums">
                    {done}/{all.length}
                  </span>
                </button>
              </div>
            </li>
          );
        })}
        <li className="flex items-start pl-3">
          <button type="button" onClick={onEdit} className="group flex flex-col items-center gap-1.5 w-16 sm:w-20" title="Pridať, premenovať alebo zmazať fázy">
            <span className="w-12 h-12 rounded-full border-2 border-dashed border-brand-300 text-brand-500 flex items-center justify-center text-lg transition-all group-hover:border-solid group-hover:bg-brand-500 group-hover:text-white group-hover:scale-110">
              ✎
            </span>
            <span className="text-[11px] leading-tight text-slate-500 group-hover:text-brand-700">Fázy</span>
          </button>
        </li>
      </ol>
    </nav>
  );
}

/* ---------- drobnosti ---------- */

function QuickAdd({ placeholder, onAdd }: { placeholder: string; onAdd: (title: string) => Promise<boolean> }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="mt-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!value.trim() || busy) return;
        setBusy(true);
        if (await onAdd(value)) setValue("");
        setBusy(false);
      }}
    >
      <label className="flex items-center gap-3 px-3 py-2 rounded-2xl border border-dashed border-brand-200 text-slate-400 focus-within:border-brand-400 focus-within:bg-white/80 focus-within:text-brand-600 hover:border-brand-300 transition-colors">
        <span aria-hidden="true" className="w-6 h-6 shrink-0 rounded-full border-2 border-current flex items-center justify-center text-sm leading-none">
          {busy ? "…" : "+"}
        </span>
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          disabled={busy}
          className="flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
        />
        {value.trim() && <kbd className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded border border-slate-200 text-slate-400">Enter</kbd>}
      </label>
    </form>
  );
}

function NothingFound({ onReset }: { onReset: () => void }) {
  return (
    <div className="cl-in mt-6 rounded-3xl bg-white/60 border border-white/80 p-10 text-center">
      <div className="text-4xl mb-2" aria-hidden="true">
        🔍
      </div>
      <p className="text-slate-600">Takú úlohu tu nemáte.</p>
      <button onClick={onReset} className="mt-3 text-sm font-medium text-brand-700 hover:underline">
        Zrušiť filtre
      </button>
    </div>
  );
}

function EmptyState({ seeding, onSeed, onBlank }: { seeding: boolean; onSeed: () => void; onBlank: () => void }) {
  return (
    <section className="cl-in mt-6 relative overflow-hidden rounded-[2rem] bg-white/75 backdrop-blur-md border border-white shadow-xl shadow-brand-900/10 p-8 sm:p-12 text-center">
      <div aria-hidden="true" className="flex justify-center gap-3 text-3xl mb-5">
        {["💍", "👗", "📸", "💐", "🎶", "🍰"].map((e, i) => (
          <span key={e} className="animate-float-slow inline-block" style={{ animationDelay: `${-i * 1.7}s`, animationDuration: "6s" }}>
            {e}
          </span>
        ))}
      </div>
      <h2 className="font-serif text-3xl sm:text-4xl text-brand-900">Celý plán svadby na jednom mieste</h2>
      <p className="mt-3 text-slate-600 max-w-xl mx-auto">
        Pripravili sme odporúčaný plán so <strong>{TEMPLATE_TASKS.length}</strong> úlohami rozdelenými podľa toho, koľko mesiacov pred svadbou ich treba vybaviť. Úlohy si potom
        upravíte, doplníte a odškrtávate.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <button
          onClick={onSeed}
          disabled={seeding}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-brand-500 to-brand-700 text-white font-semibold shadow-lg shadow-brand-600/30 hover:shadow-xl hover:-translate-y-0.5 transition-all disabled:opacity-60"
        >
          ✨ {seeding ? "Pripravujem…" : "Načítať odporúčaný plán"}
        </button>
        <button onClick={onBlank} className="px-6 py-3 rounded-full bg-white border border-brand-200 text-brand-800 font-medium hover:bg-brand-50 transition-colors">
          Začať od nuly
        </button>
      </div>
    </section>
  );
}

/* ---------- rozpočet v skratke ---------- */

function BudgetStrip({ items, total }: { items: BudgetItem[]; total: number | null }) {
  const cost = items.reduce((a, i) => a + itemCost(i), 0);
  const paid = items.reduce((a, i) => a + i.paid, 0);
  if (!items.length && total === null) {
    return (
      <Link
        href="/rozpocet"
        className="mt-4 flex items-center gap-3 rounded-2xl bg-white/60 border border-dashed border-brand-200 px-4 py-3 text-sm text-slate-600 hover:bg-white/80 hover:border-brand-300 transition-colors"
      >
        <span className="text-xl" aria-hidden="true">💶</span>
        <span className="flex-1">Nastavte si rozpočet — výdavky sa prepoja s úlohami tu v checkliste.</span>
        <span className="font-medium text-brand-700">Rozpočet →</span>
      </Link>
    );
  }
  const scale = Math.max(total ?? 0, cost, 1);
  const over = total !== null && cost > total;
  return (
    <Link
      href="/rozpocet"
      className="group mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-white/70 backdrop-blur-md border border-white shadow-sm px-4 py-3 hover:shadow-md transition-shadow"
    >
      <span className="text-xl" aria-hidden="true">💶</span>
      <span className="text-sm text-slate-600">
        Rozpočet: <strong className="text-slate-900 tabular-nums">{formatMoney(cost)}</strong>
        {total !== null && <span className="text-slate-400 tabular-nums"> z {formatMoney(total)}</span>}
        <span className="text-slate-400"> · zaplatené </span>
        <strong className="text-emerald-700 tabular-nums">{formatMoney(paid)}</strong>
      </span>
      <span className="relative flex-1 min-w-32 h-2 rounded-full bg-slate-200/80 overflow-hidden flex gap-[2px]">
        <span className="h-full bg-emerald-500" style={{ width: `${(Math.min(paid, cost) / scale) * 100}%` }} />
        <span className={`h-full ${over ? "bg-rose-400" : "bg-brand-300"}`} style={{ width: `${(Math.max(0, cost - paid) / scale) * 100}%` }} />
      </span>
      {over && <span className="text-xs font-semibold text-rose-600">⚠ prekročený</span>}
      <span className="text-sm font-medium text-brand-700 group-hover:translate-x-0.5 transition-transform">Otvoriť →</span>
    </Link>
  );
}
