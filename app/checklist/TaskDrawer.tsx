"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import DateInput from "@/app/components/DateInput";
import { useIsClient } from "@/app/guests/useIsClient";
import type { TaskPatch } from "@/app/actions/checklist";
import { formatMoney, itemCost, parseMoney } from "@/app/lib/budget";
import { ASSIGNEES, PRIORITIES, STATUSES, cleanLink, linkLabel, priorityOf, statusOf, statusPatch, type ChecklistCategory } from "@/app/lib/checklist";
import type { BudgetItem, ChecklistTask } from "@/db/schema";

import { usePlanPaths } from "./plan-paths";
import { DeadlineBadge } from "./TaskRow";

type Props = {
  task: ChecklistTask;
  categories: ChecklistCategory[];
  today: string;
  autoFocusTitle: boolean;
  expenses: BudgetItem[];
  onPatch: (patch: TaskPatch) => void;
  onToggle: (task: ChecklistTask, origin: HTMLElement | null) => void;
  onDelete: () => void;
  onClose: () => void;
  onAddExpense: (title: string, planned: number) => Promise<boolean>;
  onUnlinkExpense: (id: number) => void;
  /** Všetky položky rozpočtu (na prepojenie existujúcej). */
  budget: BudgetItem[];
  /** Názov úlohy podľa id (pri položke prepojenej inde). */
  taskTitle: (id: number) => string | undefined;
  onLinkExpense: (id: number) => void;
};

/** Detail úlohy — modal v strede obrazovky (na mobile zospodu). */
export default function TaskDrawer({
  task,
  categories,
  today,
  autoFocusTitle,
  expenses,
  onPatch,
  onToggle,
  onDelete,
  onClose,
  onAddExpense,
  onUnlinkExpense,
  budget,
  taskTitle,
  onLinkExpense,
}: Props) {
  const isClient = useIsClient();
  const paths = usePlanPaths();
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);
  const [link, setLink] = useState(task.link);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [newSub, setNewSub] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [expense, setExpense] = useState({ open: false, title: task.title, amount: "" });
  const titleRef = useRef<HTMLInputElement>(null);
  const checkRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (autoFocusTitle) titleRef.current?.select();
  }, [autoFocusTitle]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Najprv blur — rozpísaný názov / poznámka sa uloží.
      (document.activeElement as HTMLElement | null)?.blur();
      onClose();
    };
    window.addEventListener("keydown", onKey);
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = original;
    };
  }, [onClose]);

  if (!isClient) return null;

  const saveTitle = () => {
    const t = title.trim();
    if (!t) return setTitle(task.title);
    if (t !== task.title) onPatch({ title: t });
  };

  const subtasks = task.subtasks;
  const setSubtasks = (next: typeof subtasks) => onPatch({ subtasks: next });
  const subDone = subtasks.filter((s) => s.done).length;
  const prio = priorityOf(task.priority);

  const saveLink = () => {
    try {
      const clean = cleanLink(link);
      setLinkError(null);
      setLink(clean);
      if (clean !== task.link) onPatch({ link: clean });
    } catch (e) {
      setLinkError(e instanceof Error ? e.message : "Neplatný odkaz.");
    }
  };

  const planned = expenses.reduce((a, i) => a + itemCost(i), 0);
  const paid = expenses.reduce((a, i) => a + i.paid, 0);
  const amount = parseMoney(expense.amount);
  const amountBad = amount !== null && Number.isNaN(amount);

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label="Detail úlohy">
      <button aria-label="Zavrieť" onClick={onClose} className="absolute inset-0 bg-brand-950/30 backdrop-blur-[2px] cl-in" />

      <aside className="cl-pop relative w-full sm:max-w-xl max-h-[92dvh] overflow-y-auto overflow-x-hidden rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl flex flex-col">
        {/* hlavička */}
        <div className={`relative px-5 pt-5 pb-4 ${task.done ? "bg-gradient-to-br from-emerald-50 to-white" : "bg-gradient-to-br from-brand-50 to-white"}`}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] uppercase tracking-[0.25em] text-slate-400">Úloha</span>
            <button onClick={onClose} aria-label="Zavrieť" className="w-8 h-8 rounded-full text-slate-400 hover:bg-white hover:text-slate-700 transition-colors">
              ✕
            </button>
          </div>
          <div className="flex items-start gap-3">
            <button
              ref={checkRef}
              role="checkbox"
              aria-checked={task.done}
              aria-label="Hotové"
              onClick={() => onToggle(task, checkRef.current)}
              className={`mt-1 w-8 h-8 shrink-0 rounded-full border-2 flex items-center justify-center transition-all ${
                task.done ? "cl-pop bg-gradient-to-br from-emerald-400 to-emerald-600 border-emerald-500 shadow-lg shadow-emerald-500/40" : "border-brand-300 bg-white hover:border-brand-500 hover:scale-110"
              }`}
            >
              {task.done && (
                <svg viewBox="0 0 16 16" className="w-4 h-4" aria-hidden="true">
                  <path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="cl-draw" />
                </svg>
              )}
            </button>
            <input
              ref={titleRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={saveTitle}
              onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
              maxLength={200}
              aria-label="Názov úlohy"
              className={`flex-1 min-w-0 bg-transparent font-serif text-2xl leading-tight text-brand-900 rounded-lg px-1 -mx-1 focus:outline-none focus:bg-white focus:ring-2 focus:ring-brand-200 ${
                task.done ? "line-through decoration-brand-300" : ""
              }`}
            />
          </div>
          {(task.dueDate || prio.key) && (
            <div className="mt-3 ml-11 flex flex-wrap items-center gap-2 text-xs">
              {prio.key && !task.done && (
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${prio.badge}`}>
                  {prio.emoji} {prio.label}
                </span>
              )}
              {task.dueDate && <DeadlineBadge deadline={task.dueDate} today={today} done={task.done} />}
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 px-5 py-4 grid grid-cols-[minmax(0,1fr)] gap-6 content-start">
          {/* stav */}
          <Field label="Stav">
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1">
              {STATUSES.map((s) => {
                const active = statusOf(task) === s.key;
                return (
                  <button
                    key={s.key}
                    onClick={() => {
                      if (active) return;
                      // Hotovo cez onToggle → konfety a oslava ako pri odškrtnutí.
                      if (s.key === "done") onToggle(task, checkRef.current);
                      else onPatch(statusPatch(s.key));
                    }}
                    aria-pressed={active}
                    className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm transition-all ${
                      active
                        ? s.key === "done"
                          ? "bg-emerald-500 text-white shadow-sm font-semibold"
                          : s.key === "progress"
                            ? "bg-amber-400 text-amber-950 shadow-sm font-semibold"
                            : "bg-white shadow-sm text-brand-800 font-semibold"
                        : "text-slate-500 hover:text-brand-700"
                    }`}
                  >
                    <span aria-hidden="true">{s.emoji}</span>
                    {s.label}
                  </button>
                );
              })}
            </div>
          </Field>

          {/* kategória */}
          <Field label="Kategória">
            <div className="flex flex-wrap gap-1.5">
              {categories.map((c) => {
                const active = task.category === c.key;
                return (
                  <button
                    key={c.key}
                    onClick={() => onPatch({ category: c.key })}
                    aria-pressed={active}
                    className={`px-2.5 py-1 rounded-full text-xs border transition-all ${
                      active ? `${c.chip} ring-2 ring-offset-1 ring-brand-300 font-semibold` : "bg-white border-slate-200 text-slate-500 hover:border-brand-200"
                    }`}
                  >
                    {c.emoji} {c.label}
                  </button>
                );
              })}
            </div>
          </Field>

          {/* termín */}
          <Field label="Deadline">
            <div className="flex gap-1">
              <DateInput
                value={task.dueDate}
                onCommit={(v) => onPatch({ dueDate: v })}
                aria-label="Deadline"
                className="w-full h-10 rounded-xl border border-slate-200 bg-white px-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300"
              />
              {task.dueDate && (
                <button onClick={() => onPatch({ dueDate: null })} aria-label="Zrušiť deadline" className="px-3 rounded-xl text-slate-400 hover:bg-slate-100">
                  ✕
                </button>
              )}
            </div>
          </Field>

          {/* urgencia */}
          <Field label="Urgencia">
            <div className="grid grid-cols-5 gap-1 rounded-2xl bg-slate-100 p-1">
              {[...PRIORITIES].reverse().map((p) => {
                const active = task.priority === p.key;
                return (
                  <button
                    key={p.key || "none"}
                    onClick={() => onPatch({ priority: p.key })}
                    aria-pressed={active}
                    title={p.label}
                    className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] transition-all ${
                      active ? "bg-white shadow-sm text-brand-800 font-semibold" : "text-slate-500 hover:text-brand-700"
                    }`}
                  >
                    <span className="text-base leading-none" aria-hidden="true">
                      {p.key ? p.emoji : "—"}
                    </span>
                    <span className="truncate max-w-full px-0.5">{p.key ? p.label : "Žiadna"}</span>
                  </button>
                );
              })}
            </div>
          </Field>

          {/* kto */}
          <Field label="Kto to rieši">
            <div className="grid grid-cols-5 gap-1 rounded-2xl bg-slate-100 p-1">
              {ASSIGNEES.map((a) => {
                const active = task.assignee === a.key;
                return (
                  <button
                    key={a.key || "none"}
                    onClick={() => onPatch({ assignee: a.key })}
                    aria-pressed={active}
                    title={a.label}
                    className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] transition-all ${
                      active ? "bg-white shadow-sm text-brand-800 font-semibold" : "text-slate-500 hover:text-brand-700"
                    }`}
                  >
                    <span className="text-lg leading-none" aria-hidden="true">
                      {a.key ? a.emoji : "—"}
                    </span>
                    <span className="truncate max-w-full px-0.5">{a.key ? a.label.split(" ")[0] : "Nikto"}</span>
                  </button>
                );
              })}
            </div>
          </Field>

          {/* podúlohy */}
          <Field
            label="Podúlohy"
            extra={
              subtasks.length > 0 && (
                <span className="text-xs text-slate-400 tabular-nums">
                  {subDone}/{subtasks.length}
                </span>
              )
            }
          >
            {subtasks.length > 0 && (
              <div className="mb-2 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600 transition-[width] duration-500" style={{ width: `${(subDone / subtasks.length) * 100}%` }} />
              </div>
            )}
            <ul className="grid gap-1">
              {subtasks.map((s) => (
                <li key={s.id} className="cl-in group flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={s.done}
                    onChange={() => setSubtasks(subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))}
                    className="w-4 h-4 accent-[var(--color-brand-600)]"
                  />
                  <span className={`flex-1 text-sm ${s.done ? "line-through text-slate-400" : "text-slate-700"}`}>{s.text}</span>
                  <button
                    onClick={() => setSubtasks(subtasks.filter((x) => x.id !== s.id))}
                    aria-label={`Zmazať „${s.text}“`}
                    className="w-6 h-6 rounded-full text-slate-300 sm:opacity-0 group-hover:opacity-100 hover:text-rose-500 hover:bg-rose-50 transition-all"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
            <form
              className="mt-1 flex gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                const text = newSub.trim();
                if (!text) return;
                setSubtasks([...subtasks, { id: crypto.randomUUID(), text, done: false }]);
                setNewSub("");
              }}
            >
              <input
                value={newSub}
                onChange={(e) => setNewSub(e.target.value)}
                placeholder="Nová podúloha…"
                maxLength={200}
                className="min-w-0 flex-1 rounded-xl border border-dashed border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-brand-300 focus:ring-2 focus:ring-brand-100"
              />
              <button type="submit" disabled={!newSub.trim()} className="shrink-0 px-3 rounded-xl text-sm font-semibold bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-40 disabled:hover:bg-brand-600">
                + Pridať
              </button>
            </form>
          </Field>

          {/* rozpočet */}
          <Field
            label="Rozpočet"
            extra={
              <Link href={paths.budget} className="text-xs font-medium text-brand-700 hover:underline">
                Otvoriť rozpočet →
              </Link>
            }
          >
            <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50/80 to-white p-3">
              {expenses.length > 0 ? (
                <>
                  <ul className="grid gap-1.5">
                    {expenses.map((i) => {
                      const cost = itemCost(i);
                      const pct = cost ? Math.min(100, (i.paid / cost) * 100) : 0;
                      return (
                        <li key={i.id} className="group flex items-center gap-2 text-sm">
                          <span className="flex-1 min-w-0">
                            <span className="block truncate text-slate-700">{i.title}</span>
                            <span className="block h-1 mt-1 rounded-full bg-emerald-100 overflow-hidden">
                              <span className="block h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                            </span>
                          </span>
                          <span className="tabular-nums text-slate-800 font-medium">{formatMoney(cost)}</span>
                          <button
                            onClick={() => onUnlinkExpense(i.id)}
                            title="Odpojiť od úlohy (položka v rozpočte ostane)"
                            aria-label={`Odpojiť „${i.title}“`}
                            className="w-6 h-6 rounded-full text-slate-300 sm:opacity-0 group-hover:opacity-100 hover:text-slate-600 hover:bg-white transition-all"
                          >
                            ⤫
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mt-2 pt-2 border-t border-emerald-100 flex justify-between text-xs text-slate-500 tabular-nums">
                    <span>
                      Zaplatené <strong className="text-emerald-700">{formatMoney(paid)}</strong>
                    </span>
                    <span>
                      zostáva <strong className="text-slate-700">{formatMoney(Math.max(0, planned - paid))}</strong>
                    </span>
                  </div>
                </>
              ) : (
                !expense.open && <p className="text-sm text-slate-500">K úlohe zatiaľ nie je žiadny výdavok.</p>
              )}

              {expense.open ? (
                <form
                  className="mt-2 grid grid-cols-[1fr_7rem] gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!expense.title.trim() || amountBad) return;
                    if (await onAddExpense(expense.title, amount ?? 0)) setExpense({ open: false, title: task.title, amount: "" });
                  }}
                >
                  <input
                    value={expense.title}
                    onChange={(e) => setExpense({ ...expense, title: e.target.value })}
                    placeholder="Názov výdavku"
                    autoFocus
                    className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200"
                  />
                  <input
                    value={expense.amount}
                    onChange={(e) => setExpense({ ...expense, amount: e.target.value })}
                    placeholder="0 €"
                    inputMode="decimal"
                    aria-invalid={amountBad}
                    className={`h-9 rounded-xl border bg-white px-3 text-sm text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-200 ${
                      amountBad ? "border-rose-300" : "border-slate-200"
                    }`}
                  />
                  <div className="col-span-2 flex justify-end gap-2">
                    <button type="button" onClick={() => setExpense({ ...expense, open: false })} className="px-3 py-1.5 rounded-lg text-sm text-slate-500 hover:bg-slate-100">
                      Zrušiť
                    </button>
                    <button type="submit" className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700">
                      Pridať do rozpočtu
                    </button>
                  </div>
                </form>
              ) : (
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <button onClick={() => setExpense({ ...expense, open: true })} className="text-sm font-medium text-emerald-700 hover:text-emerald-800">
                    + Nový výdavok
                  </button>
                  {(() => {
                    const free = budget.filter((i) => i.taskId === null);
                    const elsewhere = budget.filter((i) => i.taskId !== null && i.taskId !== task.id);
                    if (!free.length && !elsewhere.length) return null;
                    const label = (i: BudgetItem) => `${i.title} · ${formatMoney(itemCost(i))}`;
                    return (
                      <select
                        value=""
                        onChange={(e) => e.target.value && onLinkExpense(Number(e.target.value))}
                        aria-label="Prepojiť existujúcu položku rozpočtu"
                        className="min-w-0 max-w-full flex-1 h-8 rounded-lg border border-emerald-200 bg-white px-2 text-sm text-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                      >
                        <option value="">🔗 Prepojiť existujúcu položku…</option>
                        {free.length > 0 && (
                          <optgroup label="Neprepojené">
                            {free.map((i) => (
                              <option key={i.id} value={i.id}>
                                {label(i)}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {elsewhere.length > 0 && (
                          <optgroup label="Prepojené s inou úlohou (presunie sa sem)">
                            {elsewhere.map((i) => (
                              <option key={i.id} value={i.id}>
                                {label(i)} ← {taskTitle(i.taskId!) ?? "iná úloha"}
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    );
                  })()}
                </div>
              )}
            </div>
          </Field>

          {/* poznámky */}
          <Field
            label="Odkaz"
            extra={
              task.link && (
                <a href={task.link} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-brand-700 hover:underline">
                  Otvoriť {linkLabel(task.link)} ↗
                </a>
              )
            }
          >
            <input
              value={link}
              onChange={(e) => {
                setLink(e.target.value);
                setLinkError(null);
              }}
              onBlur={saveLink}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              inputMode="url"
              placeholder="napr. web dodávateľa, zmluva v Google Drive…"
              aria-invalid={linkError !== null}
              className={`w-full h-10 rounded-xl border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300 ${linkError ? "border-rose-300" : "border-slate-200"}`}
            />
            {linkError && <p className="mt-1 text-xs text-rose-600">{linkError}</p>}
          </Field>

          <Field label="Poznámky">
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={() => notes !== task.notes && onPatch({ notes })}
              rows={4}
              maxLength={4000}
              placeholder="Kontakty, ceny, odkazy, nápady…"
              className="w-full rounded-2xl border border-slate-200 bg-amber-50/40 px-3 py-2 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-brand-200 resize-y"
            />
          </Field>
        </div>

        {/* pätička */}
        <div className="sticky bottom-0 px-5 py-3 border-t border-slate-100 bg-white/95 backdrop-blur flex items-center justify-between gap-2">
          {confirmDelete ? (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-slate-600">Naozaj zmazať?</span>
              <button onClick={onDelete} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700">
                Zmazať
              </button>
              <button onClick={() => setConfirmDelete(false)} className="px-3 py-1.5 rounded-lg text-slate-500 hover:bg-slate-100">
                Nie
              </button>
            </div>
          ) : (
            <button onClick={() => setConfirmDelete(true)} className="px-3 py-1.5 rounded-lg text-sm text-rose-600 hover:bg-rose-50">
              🗑 Zmazať úlohu
            </button>
          )}
          <button onClick={onClose} className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition-colors">
            Hotovo
          </button>
        </div>
      </aside>
    </div>,
    document.body,
  );
}

function Field({ label, extra, children }: { label: string; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</span>
        {extra}
      </div>
      {children}
    </div>
  );
}
