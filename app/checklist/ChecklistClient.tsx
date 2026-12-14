"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { createBudgetItem, updateBudgetItem } from "@/app/actions/budget";
import { addTemplateTasks, createTask, deleteTask, deleteTasks, setTasksStatus, removeTemplateTasks, setWeddingDate, updateTask, type TaskInput, type TaskPatch } from "@/app/actions/checklist";
import { formatMoney, itemCost } from "@/app/lib/budget";
import {
  ASSIGNEES,
  categoryOf,
  TEMPLATE_TASKS,
  dayNumber,
  formatDate,
  plural,
  priorityOf,
  STATUSES,
  statusInfo,
  statusOf,
  statusPatch,
  type CategoryKey,
  type CategoryDef,
  type ChecklistCategory,
} from "@/app/lib/checklist";
import type { BudgetItem, ChecklistTask } from "@/db/schema";

import { celebrate, confetti } from "./confetti";
import RemoveTemplate from "./RemoveTemplate";
import DateInput from "@/app/components/DateInput";

import { saveCategories } from "@/app/actions/categories";
import CategoryManager from "@/app/components/CategoryManager";
import NewTaskModal from "./NewTaskModal";
import ChecklistToolbar, { NO_FILTERS, SORTS, type Filters, type Sort } from "./ChecklistToolbar";
import TaskDrawer from "./TaskDrawer";
import TaskRow from "./TaskRow";
import { usePlanPaths } from "./plan-paths";

type Props = {
  initialTasks: ChecklistTask[];
  initialBudget: BudgetItem[];
  initialWeddingDate: string | null;
  initialCategories: ChecklistCategory[];
  suggestedDate: string | null;
  today: string;
  initialOpenId: number | null;
  budgetTotal: number | null;
};

const SORT_KEY = "checklist-sort";

function message(pct: number, total: number): string {
  if (total === 0) return "Začnite plánovať — odporúčaný plán máte na jedno kliknutie.";
  if (pct === 0) return "Každá veľká svadba začína prvým odškrtnutím ✨";
  if (pct < 25) return "Dobrý štart! Držte tempo.";
  if (pct < 50) return "Ide vám to — už takmer polovica 💪";
  if (pct < 75) return "Viac ako polovica je za vami 🎉";
  if (pct < 100) return "Finišujete! Už len pár drobností.";
  return "Všetko hotové. Teraz si to užite 💍";
}

export default function ChecklistClient({ initialTasks, initialBudget, initialWeddingDate, initialCategories, suggestedDate, today, initialOpenId, budgetTotal }: Props) {
  const [tasks, setTasks] = useState(initialTasks);
  const [budget, setBudget] = useState(initialBudget);
  const [weddingDate, setDate] = useState(initialWeddingDate);
  const [categories, setCategories] = useState(initialCategories);
  const [managingCats, setManagingCats] = useState(false);
  const otherCat = categoryOf(categories, "other").key;
  const [sort, setSortState] = useState<Sort>("deadline");
  // Zvolené zoradenie si pamätáme v prehliadači.
  useEffect(() => {
    const saved = localStorage.getItem(SORT_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage je až po hydratácii
    if (saved && SORTS.some((s) => s.key === saved)) setSortState(saved as Sort);
  }, []);
  const setSort = (s: Sort) => {
    setSortState(s);
    localStorage.setItem(SORT_KEY, s);
  };
  const [creating, setCreating] = useState(false);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const changeFilters = useCallback((patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch })), []);
  const [panelOpen, setPanelOpen] = useState(false);
  /** Hromadné označovanie úloh. */
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [confirmBulk, setConfirmBulk] = useState(false);
  const stopSelecting = useCallback(() => {
    setSelecting(false);
    setSelected(new Set());
    setConfirmBulk(false);
  }, []);
  useEffect(() => {
    if (!selecting) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector('[role="dialog"]') && stopSelecting();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selecting, stopSelecting]);
  const [openId, setOpenId] = useState<number | null>(initialOpenId);
  const [focusTitle, setFocusTitle] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: "ok" | "err" } | null>(null);
  const [seeding, setSeeding] = useState(false);
  /** Práve odškrtnuté úlohy chvíľu ostanú na mieste, až potom sa presunú medzi hotové. */
  const [settling, setSettling] = useState<Set<number>>(() => new Set());
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const todayN = dayNumber(today);

  const showToast = useCallback((text: string, tone: "ok" | "err" = "ok") => {
    clearTimeout(toastTimer.current);
    setToast({ text, tone });
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const fail = useCallback((e: unknown) => showToast(e instanceof Error ? e.message : "Niečo sa pokazilo.", "err"), [showToast]);

  const closeCatManager = useCallback(() => setManagingCats(false), []);
  const saveCats = async (next: CategoryDef[], moves: Record<string, string>) => {
    try {
      const saved = await saveCategories(next, moves);
      const keys = new Set(saved.map((c) => c.key));
      const fix = <T extends { category: string }>(x: T): T => (keys.has(x.category) ? x : { ...x, category: moves[x.category] ?? categoryOf(saved, x.category).key });
      setTasks((list) => list.map(fix));
      setBudget((list) => list.map(fix));
      setCategories(saved);
      showToast("Kategórie uložené.");
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  };

  /* ---------- odvodené dáta ---------- */

  const deadlineOf = useCallback((t: ChecklistTask) => t.dueDate, []);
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
    const urgent = tasks.filter((t) => priorityOf(t.priority).rank >= 3 && !t.done).length;
    const progress = tasks.filter((t) => statusOf(t) === "progress").length;
    return { total: tasks.length, done, overdue, soon, urgent, progress, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
  }, [tasks, isOverdue, deadlineOf, todayN]);

  /** Výdavky z rozpočtu podľa úlohy. */
  const expensesByTask = useMemo(() => {
    const m = new Map<number, BudgetItem[]>();
    for (const i of budget) if (i.taskId !== null) m.set(i.taskId, [...(m.get(i.taskId) ?? []), i]);
    return m;
  }, [budget]);

  const matches = useCallback(
    (t: ChecklistTask) => {
      const f = filters;
      const q = f.query.trim().toLowerCase();
      if (q && !t.title.toLowerCase().includes(q) && !t.notes.toLowerCase().includes(q)) return false;
      // Práve odškrtnutá ešte chvíľu ostane vo výpise.
      const status = settling.has(t.id) ? "todo" : statusOf(t);
      if (f.status !== "all" && f.status !== status) return false;
      // „Spolu“ patrí aj neveste, aj ženíchovi.
      if (f.who !== "any" && t.assignee !== f.who && !((f.who === "bride" || f.who === "groom") && t.assignee === "both")) return false;
      if (f.cat !== "any" && categoryOf(categories, t.category).key !== f.cat) return false;
      if (f.prio !== "any" && (t.priority || "") !== f.prio) return false;
      if (f.due !== "any") {
        const left = deadlineOf(t) ? dayNumber(deadlineOf(t)!) - todayN : null;
        if (f.due === "none") {
          if (left !== null) return false;
        } else {
          if (left === null) return false;
          if (f.due === "overdue" && (left >= 0 || status === "done")) return false;
          if (f.due === "week" && (left < 0 || left > 7)) return false;
          if (f.due === "month" && (left < 0 || left > 30)) return false;
          if (f.due === "quarter" && (left < 0 || left > 91)) return false;
          if (f.due === "later" && left <= 91) return false;
        }
      }
      switch (f.extra) {
        case "money":
          return expensesByTask.has(t.id);
        case "nomoney":
          return !expensesByTask.has(t.id);
        case "link":
          return Boolean(t.link);
        case "notes":
          return Boolean(t.notes.trim());
        case "subtasks":
          return t.subtasks.some((x) => !x.done);
        default:
          return true;
      }
    },
    [filters, settling, deadlineOf, todayN, categories, expensesByTask],
  );

  const sortTasks = useCallback(
    (list: ChecklistTask[]) => {
      const catIndex = new Map(categories.map((c, i) => [c.key, i]));
      const due = (t: ChecklistTask) => (t.dueDate ? dayNumber(t.dueDate) : Number.POSITIVE_INFINITY);
      const rank = (t: ChecklistTask) => priorityOf(t.priority).rank;
      const cat = (t: ChecklistTask) => catIndex.get(categoryOf(categories, t.category).key) ?? 0;
      const st = (t: ChecklistTask) => statusInfo(statusOf(t)).rank;
      // Nepriradené na koniec.
      const who = (t: ChecklistTask) => (t.assignee ? ASSIGNEES.findIndex((a) => a.key === t.assignee) : 99);
      return [...list].sort((a, b) => {
        // Hotové vždy dole (práve odškrtnuté chvíľu ostanú na mieste).
        const ad = a.done && !settling.has(a.id);
        const bd = b.done && !settling.has(b.id);
        if (ad !== bd) return ad ? 1 : -1;
        const byDue = due(a) - due(b);
        const byRank = rank(b) - rank(a);
        const order = a.orderIndex - b.orderIndex || a.id - b.id;
        switch (sort) {
          case "priority":
            return byRank || byDue || order;
          case "category":
            return cat(a) - cat(b) || byDue || byRank || order;
          case "status":
            return st(a) - st(b) || byDue || byRank || order;
          case "assignee":
            return who(a) - who(b) || byDue || byRank || order;
          case "title":
            return a.title.localeCompare(b.title, "sk") || order;
          case "created":
            return order;
          case "newest":
            return -order;
          default:
            return byDue || byRank || order;
        }
      });
    },
    [settling, sort, categories],
  );

  const templateCount = useMemo(() => {
    const titles = new Set(TEMPLATE_TASKS.map((t) => t.title.toLowerCase()));
    return tasks.filter((t) => titles.has(t.title.toLowerCase())).length;
  }, [tasks]);


  const resetFilters = () => setFilters(NO_FILTERS);

  /* ---------- zmeny ---------- */

  const patchTask = useCallback(
    async (id: number, patch: TaskPatch) => {
      const before = tasks.find((t) => t.id === id);
      if (!before) return;
      // Ako na serveri: hotová úloha už nie je „v procese“.
      const local = patch.done !== undefined && patch.inProgress === undefined ? { ...patch, inProgress: false } : patch;
      setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, ...local } : t)));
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
        }
      }
      void patchTask(task.id, { done });
    },
    [tasks, patchTask, showToast],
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
    async (title: string, category: CategoryKey, open = false, extra: Partial<TaskInput> = {}) => {
      try {
        const row = await createTask({ title, category, assignee: "", ...extra });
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
    [fail],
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

  const openTask = tasks.find((t) => t.id === openId) ?? null;

  /* ---------- render ---------- */

  const rowProps = (t: ChecklistTask) => ({
    task: t,
    categories,
    today,
    overdue: isOverdue(t),
    settling: settling.has(t.id),
    money: (() => {
      const list = expensesByTask.get(t.id);
      return list?.length ? formatMoney(list.reduce((a, i) => a + itemCost(i), 0)) : null;
    })(),
    onToggle: toggle,
    onOpen: () => {
      setFocusTitle(false);
      setOpenId(t.id);
    },
    onSubtasks: (next: ChecklistTask["subtasks"]) => patchTask(t.id, { subtasks: next }),
    selecting,
    selected: selected.has(t.id),
    onSelect: () =>
      setSelected((s) => {
        const n = new Set(s);
        if (n.has(t.id)) n.delete(t.id);
        else n.add(t.id);
        return n;
      }),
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

      {tasks.length === 0 ? (
        <EmptyState seeding={seeding} onSeed={seed} onBlank={() => setCreating(true)} />
      ) : (
        <>
          <ChecklistToolbar
            filters={filters}
            onChange={changeFilters}
            counts={{ all: stats.total, todo: stats.total - stats.done - stats.progress, progress: stats.progress, done: stats.done, overdue: stats.overdue }}
            categories={categories}
            sort={sort}
            onSort={setSort}
            panelOpen={panelOpen}
            onTogglePanel={() => setPanelOpen((v) => !v)}
            onManageCategories={() => setManagingCats(true)}
            onNew={() => setCreating(true)}
            selecting={selecting}
            onToggleSelect={() => (selecting ? stopSelecting() : setSelecting(true))}
          />

          {(() => {
            const list = sortTasks(tasks.filter(matches));
            const visibleIds = list.map((t) => t.id);
            const allVisible = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
            return list.length ? (
              <>
              {selecting && (
                <div className="fixed z-40 left-1/2 -translate-x-1/2 bottom-5 w-[min(56rem,calc(100%-2rem))] flex flex-wrap items-center gap-2 rounded-2xl bg-brand-900/95 text-white px-4 py-2.5 shadow-2xl backdrop-blur">
                  <span className="text-sm font-semibold tabular-nums">
                    {selected.size} {plural(selected.size, "označená", "označené", "označených")}
                  </span>
                  <button
                    onClick={() => setSelected(allVisible ? new Set() : new Set(visibleIds))}
                    className="text-sm text-white/80 hover:text-white underline-offset-2 hover:underline"
                  >
                    {allVisible ? "Odznačiť všetky" : `Označiť všetky (${visibleIds.length})`}
                  </button>
                  <span className="flex-1" />
                  {!confirmBulk && (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-white/10 p-1">
                      <span className="px-1.5 text-xs text-white/70">Stav:</span>
                      {STATUSES.map((st) => (
                        <button
                          key={st.key}
                          disabled={selected.size === 0}
                          onClick={async () => {
                            const ids = new Set(selected);
                            const before = tasks;
                            const patch = statusPatch(st.key);
                            setTasks((ts) => ts.map((t) => (ids.has(t.id) ? { ...t, ...patch } : t)));
                            if (st.key === "done") confetti(window.innerWidth / 2, window.innerHeight - 60, { count: 50, power: 10 });
                            stopSelecting();
                            try {
                              const rows = await setTasksStatus([...ids], st.key);
                              const byId = new Map(rows.map((r) => [r.id, r]));
                              setTasks((ts) => ts.map((t) => byId.get(t.id) ?? t));
                              showToast(`${st.emoji} ${rows.length} ${plural(rows.length, "úloha", "úlohy", "úloh")} → ${st.label.toLowerCase()}`);
                            } catch (e) {
                              setTasks(before);
                              fail(e);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg text-sm hover:bg-white/15 disabled:opacity-40 disabled:hover:bg-transparent"
                          title={`Presunúť označené do stavu „${st.label}“`}
                        >
                          <span aria-hidden="true">{st.emoji}</span> {st.label}
                        </button>
                      ))}
                    </span>
                  )}
                  {confirmBulk ? (
                    <>
                      <span className="text-sm">Zmazať {selected.size} {plural(selected.size, "úlohu", "úlohy", "úloh")}?</span>
                      <button
                        onClick={async () => {
                          const ids = [...selected];
                          const before = { tasks, budget };
                          const gone = new Set(ids);
                          setTasks((ts) => ts.filter((t) => !gone.has(t.id)));
                          setBudget((b) => b.map((i) => (i.taskId !== null && gone.has(i.taskId) ? { ...i, taskId: null } : i)));
                          if (openId !== null && gone.has(openId)) setOpenId(null);
                          stopSelecting();
                          try {
                            const n = await deleteTasks(ids);
                            showToast(`Zmazané: ${n} ${plural(n, "úloha", "úlohy", "úloh")}.`);
                          } catch (e) {
                            setTasks(before.tasks);
                            setBudget(before.budget);
                            fail(e);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-rose-500 text-sm font-semibold hover:bg-rose-600"
                      >
                        Áno, zmazať
                      </button>
                      <button onClick={() => setConfirmBulk(false)} className="px-3 py-1.5 rounded-lg text-sm text-white/80 hover:bg-white/10">
                        Nie
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => setConfirmBulk(true)}
                        disabled={selected.size === 0}
                        className="px-3 py-1.5 rounded-lg bg-rose-500 text-sm font-semibold hover:bg-rose-600 disabled:opacity-40 disabled:hover:bg-rose-500"
                      >
                        🗑 Zmazať
                      </button>
                      <button onClick={stopSelecting} className="px-3 py-1.5 rounded-lg text-sm text-white/80 hover:bg-white/10">
                        Zrušiť
                      </button>
                    </>
                  )}
                </div>
              )}
              <ul className={`mt-3 grid gap-1.5 ${selecting ? "pb-20" : ""}`}>
                {list.map((t) => (
                  <TaskRow key={t.id} {...rowProps(t)} />
                ))}
              </ul>
              </>
            ) : (
              <NothingFound onReset={resetFilters} />
            );
          })()}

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

      {creating && (
        <NewTaskModal
          categories={categories}
          category={otherCat}
          assignee={filters.who === "any" ? "" : filters.who}
          onClose={() => setCreating(false)}
          onCreate={async ({ title, category, ...extra }) => {
            const ok = await add(title, category, false, extra);
            if (ok) showToast("Úloha pridaná ✨");
            return ok;
          }}
        />
      )}
      {managingCats && (
        <CategoryManager
          categories={categories}
          counts={tasks.reduce((m, t) => m.set(categoryOf(categories, t.category).key, (m.get(categoryOf(categories, t.category).key) ?? 0) + 1), new Map<string, number>())}
          noun={["úloha", "úlohy", "úloh"]}
          onClose={closeCatManager}
          onSave={saveCats}
        />
      )}
      {openTask && (
        <TaskDrawer
          categories={categories}
          key={openTask.id}
          task={openTask}
          today={today}
          autoFocusTitle={focusTitle}
          expenses={expensesByTask.get(openTask.id) ?? []}
          onAddExpense={async (title, planned) => {
            try {
              const row = await createBudgetItem({ title, planned, category: categoryOf(categories, openTask.category).key, taskId: openTask.id });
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
          budget={budget}
          taskTitle={(id) => tasks.find((t) => t.id === id)?.title}
          onLinkExpense={async (id) => {
            const before = budget;
            setBudget((b) => b.map((i) => (i.id === id ? { ...i, taskId: openTask.id } : i)));
            try {
              await updateBudgetItem(id, { taskId: openTask.id });
              showToast("🔗 Položka rozpočtu prepojená.");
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
  stats: { total: number; done: number; overdue: number; soon: number; urgent: number; progress: number; pct: number };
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
          <Stat value={stats.urgent} label="urgentných 🔥" />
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



/* ---------- drobnosti ---------- */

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
  const paths = usePlanPaths();
  const cost = items.reduce((a, i) => a + itemCost(i), 0);
  const paid = items.reduce((a, i) => a + i.paid, 0);
  if (!items.length && total === null) {
    return (
      <Link
        href={paths.budget}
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
      href={paths.budget}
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
