"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { TaskInput } from "@/app/actions/checklist";
import DateInput from "@/app/components/DateInput";
import Picker from "@/app/components/Picker";
import {
  ASSIGNEES,
  PRIORITIES,
  cleanLink,
  type AssigneeKey,
  type CategoryKey,
  type ChecklistCategory,
  type PriorityKey,
} from "@/app/lib/checklist";

type Props = {
  categories: ChecklistCategory[];
  category: CategoryKey;
  assignee: AssigneeKey;
  onClose: () => void;
  /** Vráti true, keď sa úloha uložila. */
  onCreate: (input: TaskInput & { subtasks: string[] }) => Promise<boolean>;
};

const field = "w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-200";

/** Nová úloha so všetkými detailmi naraz — klasický modal v strede obrazovky. */
export default function NewTaskModal({ categories, category: initialCategory, assignee: initialAssignee, onClose, onCreate }: Props) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(initialCategory);
  const [assignee, setAssignee] = useState<AssigneeKey>(initialAssignee);
  const [priority, setPriority] = useState<PriorityKey>("");
  const [inProgress, setInProgress] = useState(false);
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [subtasks, setSubtasks] = useState<string[]>([]);
  const [newSub, setNewSub] = useState("");
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titleRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const canSave = title.trim() !== "" && !busy;

  const addSub = () => {
    const t = newSub.trim();
    if (t) setSubtasks([...subtasks, t]);
    setNewSub("");
  };

  const submit = async () => {
    if (!canSave) return;
    let cleanedLink = "";
    try {
      cleanedLink = cleanLink(link);
    } catch (e) {
      setLinkError(e instanceof Error ? e.message : "Neplatný odkaz.");
      return;
    }
    setBusy(true);
    const pending = newSub.trim();
    const ok = await onCreate({
      title,
      category,
      assignee,
      priority,
      inProgress,
      dueDate,
      link: cleanedLink,
      notes,
      subtasks: pending ? [...subtasks, pending] : subtasks,
    });
    setBusy(false);
    if (ok) onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label="Nová úloha">
      <button aria-label="Zavrieť" onClick={onClose} className="absolute inset-0 bg-brand-950/30 backdrop-blur-[2px] cl-in" />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="cl-pop relative w-full sm:max-w-xl max-h-[92dvh] overflow-y-auto overflow-x-hidden rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 pt-5 pb-3 bg-gradient-to-br from-brand-50 to-white">
          <div>
            <span className="text-[11px] uppercase tracking-[0.25em] text-slate-400">Checklist</span>
            <h2 className="font-serif text-2xl text-brand-900">Nová úloha</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Zavrieť" className="w-8 h-8 rounded-full text-slate-400 hover:bg-white hover:text-slate-700">
            ✕
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 px-5 pb-5">
          <div className="sm:col-span-2">
            <Labeled label="Názov">
              <input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="napr. Objednať tortu" className={field} />
            </Labeled>
          </div>

          <Labeled label="Kategória">
            <Picker
              value={category}
              onChange={(v) => v && setCategory(v)}
              options={categories.map((c) => ({ value: c.key, label: c.label, emoji: c.emoji }))}
              ariaLabel="Kategória"
              className={field}
            />
          </Labeled>
          <Labeled label="Deadline">
            <div className="flex gap-1">
              <DateInput value={dueDate} onCommit={setDueDate} aria-label="Deadline" className={field} />
              {dueDate && (
                <button type="button" onClick={() => setDueDate(null)} aria-label="Zrušiť deadline" className="px-3 rounded-xl text-slate-400 hover:bg-slate-100">
                  ✕
                </button>
              )}
            </div>
          </Labeled>

          <div className="sm:col-span-2">
            <Labeled label="Stav">
              <Segment
                value={inProgress ? "progress" : "todo"}
                options={[
                  { key: "todo", emoji: "○", label: "Nezačatá" },
                  { key: "progress", emoji: "◐", label: "V procese" },
                ]}
                onChange={(v) => setInProgress(v === "progress")}
              />
            </Labeled>
          </div>

          <div className="sm:col-span-2">
            <Labeled label="Urgencia">
              <Segment
                value={priority}
                options={[...PRIORITIES].reverse().map((p) => ({ key: p.key, emoji: p.key ? p.emoji : "—", label: p.key ? p.label : "Žiadna" }))}
                onChange={setPriority}
              />
            </Labeled>
          </div>

          <div className="sm:col-span-2">
            <Labeled label="Kto to rieši">
              <Segment
                value={assignee}
                options={ASSIGNEES.map((a) => ({ key: a.key, emoji: a.key ? a.emoji : "—", label: a.key ? a.label.split(" ")[0] : "Nikto" }))}
                onChange={setAssignee}
              />
            </Labeled>
          </div>

          <div className="sm:col-span-2">
            <Labeled label="Podúlohy">
              {subtasks.length > 0 && (
                <ul className="mb-1 grid gap-1">
                  {subtasks.map((s, i) => (
                    <li key={i} className="flex items-center gap-2 rounded-xl px-2 py-1 bg-slate-50 text-sm text-slate-700">
                      <span aria-hidden="true" className="text-slate-300">○</span>
                      <span className="flex-1">{s}</span>
                      <button type="button" onClick={() => setSubtasks(subtasks.filter((_, j) => j !== i))} aria-label={`Odstrániť „${s}“`} className="w-6 h-6 rounded-full text-slate-400 hover:text-rose-500 hover:bg-rose-50">
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-1.5">
                <input
                  value={newSub}
                  onChange={(e) => setNewSub(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    addSub();
                  }}
                  placeholder="Nová podúloha…"
                  maxLength={200}
                  className="min-w-0 flex-1 rounded-xl border border-dashed border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-brand-300 focus:ring-2 focus:ring-brand-100"
                />
                <button type="button" onClick={addSub} disabled={!newSub.trim()} className="shrink-0 px-3 rounded-xl text-sm font-semibold bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-40 disabled:hover:bg-brand-600">
                  + Pridať
                </button>
              </div>
            </Labeled>
          </div>

          <div className="sm:col-span-2">
            <Labeled label="Odkaz">
              <input
                value={link}
                onChange={(e) => {
                  setLink(e.target.value);
                  setLinkError(null);
                }}
                inputMode="url"
                placeholder="napr. web dodávateľa, zmluva v Google Drive…"
                aria-invalid={linkError !== null}
                className={`${field} ${linkError ? "border-rose-300" : ""}`}
              />
              {linkError && <p className="mt-1 text-xs text-rose-600">{linkError}</p>}
            </Labeled>
          </div>

          <div className="sm:col-span-2">
            <Labeled label="Poznámka">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                maxLength={4000}
                placeholder="Kontakty, ceny, nápady…"
                className="w-full rounded-2xl border border-slate-200 bg-amber-50/40 px-3 py-2 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-brand-200 resize-y"
              />
            </Labeled>
          </div>
        </div>

        <div className="sticky bottom-0 flex justify-end gap-2 px-5 py-3 border-t border-slate-100 bg-white/95 backdrop-blur">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-sm text-slate-500 hover:bg-slate-100">
            Zrušiť
          </button>
          <button
            type="submit"
            disabled={!canSave}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-brand-500 to-brand-700 text-white text-sm font-semibold shadow-md shadow-brand-600/30 disabled:opacity-50"
          >
            {busy ? "Ukladám…" : "Pridať úlohu"}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}

function Segment<T extends string>({ value, options, onChange }: { value: T; options: { key: T; emoji: string; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="grid gap-1 rounded-2xl bg-slate-100 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => {
        const active = value === o.key;
        return (
          <button
            key={o.key || "none"}
            type="button"
            onClick={() => onChange(o.key)}
            aria-pressed={active}
            title={o.label}
            className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] transition-all ${
              active ? "bg-white shadow-sm text-brand-800 font-semibold" : "text-slate-500 hover:text-brand-700"
            }`}
          >
            <span className="text-base leading-none" aria-hidden="true">
              {o.emoji}
            </span>
            <span className="truncate max-w-full px-0.5">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="block mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</span>
      {children}
    </div>
  );
}
