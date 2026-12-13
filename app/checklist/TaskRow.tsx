"use client";

import { useRef } from "react";

import { ASSIGNEES, categoryOf, dayNumber, formatDate, linkLabel, plural, priorityOf, statusOf, type ChecklistCategory } from "@/app/lib/checklist";
import type { ChecklistTask } from "@/db/schema";

type Props = {
  categories: ChecklistCategory[];
  task: ChecklistTask;
  today: string;
  overdue: boolean;
  /** Práve odškrtnutá — ešte ostáva na mieste. */
  settling: boolean;
  /** Súčet z rozpočtu naviazaný na úlohu (napr. „1 200 €“). */
  money?: string | null;
  onToggle: (task: ChecklistTask, origin: HTMLElement | null) => void;
  onOpen: () => void;
};

/** Termín ako krátky, farebný štítok. */
export function DeadlineBadge({ deadline, today, done }: { deadline: string; today: string; done: boolean }) {
  const diff = dayNumber(deadline) - dayNumber(today);
  const pin = "📅 ";
  if (done) return <span className="text-slate-400">{pin + formatDate(deadline)}</span>;
  if (diff < 0)
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200 font-semibold">
        ⏰ {-diff} {plural(-diff, "deň", "dni", "dní")} po termíne
      </span>
    );
  if (diff === 0) return <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 font-semibold">{pin}dnes</span>;
  if (diff <= 14)
    return (
      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
        {pin}o {diff} {plural(diff, "deň", "dni", "dní")}
      </span>
    );
  return <span className="text-slate-500">{pin + formatDate(deadline)}</span>;
}

export default function TaskRow({ task, categories, today, overdue, settling, money, onToggle, onOpen }: Props) {
  const checkRef = useRef<HTMLButtonElement>(null);
  const cat = categoryOf(categories, task.category);
  const who = ASSIGNEES.find((a) => a.key === task.assignee && a.key);
  const prio = priorityOf(task.priority);
  const subDone = task.subtasks.filter((s) => s.done).length;
  const subTotal = task.subtasks.length;
  const faded = task.done && !settling;
  const progress = statusOf(task) === "progress";

  return (
    <li
      className={`cl-in group relative flex items-start gap-3 rounded-2xl border px-3 py-2.5 transition-all duration-300 ${
        faded
          ? "bg-white/40 border-transparent"
          : overdue
            ? "bg-rose-50/80 border-rose-200 hover:shadow-md hover:shadow-rose-500/10"
            : "bg-white/90 border-white hover:border-brand-200 hover:shadow-md hover:shadow-brand-500/10 hover:-translate-y-px"
      }`}
    >
      {!faded && prio.rank >= 3 && (
        <span aria-hidden="true" className={`absolute left-0 top-3 bottom-3 w-1 rounded-r-full ${prio.key === "urgent" ? "bg-rose-500" : "bg-orange-400"}`} />
      )}

      <button
        ref={checkRef}
        type="button"
        role="checkbox"
        aria-checked={task.done}
        aria-label={task.done ? `Označiť „${task.title}“ ako nehotovú` : `Odškrtnúť „${task.title}“`}
        onClick={() => onToggle(task, checkRef.current)}
        className={`mt-0.5 relative w-6 h-6 shrink-0 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${
          task.done
            ? "cl-pop bg-gradient-to-br from-brand-400 to-brand-600 border-brand-500 shadow-md shadow-brand-500/40"
            : progress
              ? "border-amber-400 bg-[linear-gradient(90deg,var(--color-amber-300)_50%,white_50%)] hover:scale-110"
              : "border-brand-300 bg-white hover:border-brand-500 hover:bg-brand-50 hover:scale-110"
        }`}
      >
        {task.done ? (
          <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" aria-hidden="true">
            <path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="cl-draw" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 opacity-0 group-hover:opacity-40 transition-opacity" aria-hidden="true">
            <path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="text-brand-500" />
          </svg>
        )}
      </button>

      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className={`block text-[15px] leading-snug transition-colors ${faded ? "text-slate-400" : "text-slate-800"}`}>
          <span className={task.done ? "cl-strike" : undefined}>{task.title}</span>
        </span>
        <span className={`mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs ${faded ? "opacity-60" : ""}`}>
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${cat.chip}`}>
            <span aria-hidden="true">{cat.emoji}</span>
            {cat.label}
          </span>
          {progress && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border bg-amber-50 text-amber-800 border-amber-300 font-semibold">
              <span aria-hidden="true">◐</span>V procese
            </span>
          )}
          {prio.key && !task.done && (
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${prio.badge}`}>
              <span aria-hidden="true">{prio.emoji}</span>
              {prio.label}
            </span>
          )}
          {who && (
            <span className="text-slate-500" title={who.label}>
              {who.emoji} {who.label}
            </span>
          )}
          {task.dueDate && <DeadlineBadge deadline={task.dueDate} today={today} done={task.done} />}
          {subTotal > 0 && (
            <span className="inline-flex items-center gap-1.5 text-slate-500 tabular-nums" title="Podúlohy">
              <span className="relative w-10 h-1 rounded-full bg-slate-200 overflow-hidden">
                <span className="absolute inset-y-0 left-0 bg-brand-500 rounded-full transition-[width] duration-500" style={{ width: `${(subDone / subTotal) * 100}%` }} />
              </span>
              {subDone}/{subTotal}
            </span>
          )}
          {money && <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">💰 {money}</span>}
          {task.notes && (
            <span className="text-slate-400" title={task.notes.slice(0, 200)} aria-label="Má poznámku">
              📝
            </span>
          )}
        </span>
      </button>

      {task.link && (
        <a
          href={task.link}
          target="_blank"
          rel="noopener noreferrer"
          title={task.link}
          className="shrink-0 self-center inline-flex items-center gap-1 max-w-[9rem] px-2 py-1 rounded-full bg-white border border-slate-200 text-xs text-brand-700 hover:border-brand-300 hover:bg-brand-50"
        >
          🔗 <span className="hidden sm:inline truncate">{linkLabel(task.link)}</span>
        </a>
      )}
    </li>
  );
}
