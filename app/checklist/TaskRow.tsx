"use client";

import { useRef, useState } from "react";

import { ASSIGNEES, categoryOf, dayNumber, formatDate, linkLabel, plural, priorityOf, statusOf, type ChecklistCategory } from "@/app/lib/checklist";
import type { ChecklistSubtask, ChecklistTask } from "@/db/schema";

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
  onSubtasks: (next: ChecklistSubtask[]) => void;
  /** Režim hromadného označovania: klik na riadok ho označí namiesto otvorenia. */
  selecting?: boolean;
  selected?: boolean;
  onSelect?: () => void;
};

/** Koľko podúloh ukázať v riadku, kým sa nerozbalia všetky. */
const SUB_PREVIEW = 4;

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

export default function TaskRow({ task, categories, today, overdue, settling, money, onToggle, onOpen, onSubtasks, selecting = false, selected = false, onSelect }: Props) {
  const [allSubs, setAllSubs] = useState(false);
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
      // Klik na voľné miesto riadku (aj pod podúlohami) = ako klik na názov.
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("input, button, a, label, select, textarea")) return;
        if (window.getSelection()?.toString()) return;
        if (selecting) onSelect?.();
        else onOpen();
      }}
      className={`cl-in group relative flex items-start gap-3 rounded-2xl border px-3 py-2.5 cursor-pointer transition-all duration-300 ${
        selected
          ? "bg-brand-50 border-brand-400 ring-2 ring-brand-300"
          : faded
          ? "bg-white/40 border-transparent"
          : overdue
            ? "bg-rose-50/80 border-rose-200 hover:shadow-md hover:shadow-rose-500/10"
            : "bg-white/90 border-white hover:border-brand-200 hover:shadow-md hover:shadow-brand-500/10 hover:-translate-y-px"
      }`}
    >
      {!faded && prio.rank >= 3 && (
        <span aria-hidden="true" className={`absolute left-0 top-3 bottom-3 w-1 rounded-r-full ${prio.key === "urgent" ? "bg-rose-500" : "bg-orange-400"}`} />
      )}

      {selecting && (
        <input
          type="checkbox"
          checked={selected}
          onChange={onSelect}
          aria-label={`Označiť „${task.title}“`}
          className="mt-1 w-5 h-5 shrink-0 cursor-pointer accent-[var(--color-brand-600)]"
        />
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

      <div className="min-w-0 flex-1">
      <button type="button" onClick={selecting ? onSelect : onOpen} className="w-full text-left">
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
          {money && <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">💰 {money}</span>}
          {task.notes && (
            <span className="text-slate-400" title={task.notes.slice(0, 200)} aria-label="Má poznámku">
              📝
            </span>
          )}
        </span>
      </button>
      {subTotal > 0 && (
        <SubtaskList
          subtasks={task.subtasks}
          done={subDone}
          faded={faded}
          all={allSubs}
          onAll={() => setAllSubs((v) => !v)}
          onChange={onSubtasks}
        />
      )}
      </div>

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

function SubtaskList({
  subtasks,
  done,
  faded,
  all,
  onAll,
  onChange,
}: {
  subtasks: ChecklistSubtask[];
  done: number;
  faded: boolean;
  all: boolean;
  onAll: () => void;
  onChange: (next: ChecklistSubtask[]) => void;
}) {
  // Nehotové najprv, aby bolo hneď vidieť, čo ostáva.
  const ordered = [...subtasks.filter((s) => !s.done), ...subtasks.filter((s) => s.done)];
  const shown = all ? ordered : ordered.slice(0, SUB_PREVIEW);
  const hidden = ordered.length - shown.length;
  return (
    <div className={`mt-2 ${faded ? "opacity-60" : ""}`}>
      <div className="flex items-center gap-2 text-[11px] text-slate-400 tabular-nums">
        <span className="relative w-16 h-1 rounded-full bg-slate-200 overflow-hidden">
          <span className="absolute inset-y-0 left-0 bg-brand-500 rounded-full transition-[width] duration-500" style={{ width: `${(done / subtasks.length) * 100}%` }} />
        </span>
        Podúlohy {done}/{subtasks.length}
      </div>
      <ul className="mt-1 grid gap-0.5">
        {shown.map((s) => (
          <li key={s.id}>
            <label className="group/sub inline-flex max-w-full items-center gap-2 rounded-lg px-1 -mx-1 py-0.5 text-[13px] cursor-pointer hover:bg-brand-50/70">
              <input
                type="checkbox"
                checked={s.done}
                onChange={() => onChange(subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))}
                className="w-3.5 h-3.5 shrink-0 accent-[var(--color-brand-600)]"
              />
              <span className={`truncate ${s.done ? "line-through text-slate-400" : "text-slate-600"}`}>{s.text}</span>
            </label>
          </li>
        ))}
      </ul>
      {(hidden > 0 || all) && ordered.length > SUB_PREVIEW && (
        <button type="button" onClick={onAll} className="mt-0.5 text-xs font-medium text-brand-700 hover:underline">
          {all ? "Zobraziť menej" : `+ ďalšie ${hidden}`}
        </button>
      )}
    </div>
  );
}
