"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { BudgetItemInput } from "@/app/actions/budget";
import DateInput from "@/app/components/DateInput";
import { PAYMENT_KIND_LABELS, parseMoney } from "@/app/lib/budget";
import { type CategoryKey, type ChecklistCategory } from "@/app/lib/checklist";
import type { BudgetPayment } from "@/db/schema";

type TaskLite = { id: number; title: string; done: boolean; phase: string };

type Props = {
  category: CategoryKey;
  initialTitle: string;
  initialPlanned: string;
  tasks: TaskLite[];
  categories: ChecklistCategory[];
  today: string;
  onClose: () => void;
  /** Vráti true, keď sa položka uložila. */
  onCreate: (input: BudgetItemInput) => Promise<boolean>;
};

const field = "w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-200";

/** Nová položka rozpočtu so všetkými detailmi naraz. */
export default function NewItemModal({ category: initialCategory, initialTitle, initialPlanned, tasks, categories, today, onClose, onCreate }: Props) {
  const [title, setTitle] = useState(initialTitle);
  const [category, setCategory] = useState(initialCategory);
  const [planned, setPlanned] = useState(initialPlanned);
  const [actual, setActual] = useState("");
  const [deposit, setDeposit] = useState("");
  const [vendor, setVendor] = useState("");
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [taskId, setTaskId] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [paid, setPaid] = useState("");
  const [paidKind, setPaidKind] = useState<BudgetPayment["kind"]>("deposit");
  const [paidDate, setPaidDate] = useState(today);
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

  const money = { planned: parseMoney(planned), actual: parseMoney(actual), deposit: parseMoney(deposit), paid: parseMoney(paid) };
  const bad = (k: keyof typeof money) => money[k] !== null && Number.isNaN(money[k]);
  const anyBad = bad("planned") || bad("actual") || bad("deposit") || bad("paid");
  const canSave = title.trim() !== "" && !anyBad && !busy;

  const submit = async () => {
    if (!canSave) return;
    setBusy(true);
    const ok = await onCreate({
      title,
      category,
      planned: money.planned ?? 0,
      actual: money.actual,
      deposit: money.deposit,
      vendor,
      notes,
      dueDate,
      taskId,
      payment: money.paid ? { amount: money.paid, kind: paidKind, date: paidDate } : null,
    });
    setBusy(false);
    if (ok) onClose();
  };

  const moneyField = (k: keyof typeof money, value: string, set: (v: string) => void, placeholder: string) => (
    <input
      value={value}
      onChange={(e) => set(e.target.value)}
      placeholder={placeholder}
      inputMode="decimal"
      aria-invalid={bad(k)}
      className={`${field} text-right tabular-nums ${bad(k) ? "border-rose-300" : ""}`}
    />
  );

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label="Nová položka rozpočtu">
      <button aria-label="Zavrieť" onClick={onClose} className="absolute inset-0 bg-brand-950/30 backdrop-blur-[2px] cl-in" />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="cl-pop relative w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 pt-5 pb-3 bg-gradient-to-br from-brand-50 to-white">
          <div>
            <span className="text-[11px] uppercase tracking-[0.25em] text-slate-400">Rozpočet</span>
            <h2 className="font-serif text-2xl text-brand-900">Nová položka</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Zavrieť" className="w-8 h-8 rounded-full text-slate-400 hover:bg-white hover:text-slate-700">
            ✕
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 px-5 pb-5">
          <div className="sm:col-span-2">
            <Labeled label="Názov">
              <input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="napr. Fotograf" className={field} />
            </Labeled>
          </div>
          <Labeled label="Kategória">
            <select value={category} onChange={(e) => setCategory(e.target.value as CategoryKey)} className={field}>
              {categories.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.emoji} {c.label}
                </option>
              ))}
            </select>
          </Labeled>
          <Labeled label="Dodávateľ">
            <input value={vendor} onChange={(e) => setVendor(e.target.value)} maxLength={120} placeholder="napr. Foto Novák" className={field} />
          </Labeled>
          <Labeled label="Plán (€)">{moneyField("planned", planned, setPlanned, "0")}</Labeled>
          <Labeled label="Skutočná cena (€)">{moneyField("actual", actual, setActual, "zatiaľ nevieme")}</Labeled>
          <Labeled label="Dohodnutá záloha (€)">{moneyField("deposit", deposit, setDeposit, "—")}</Labeled>
          <Labeled label="Splatnosť doplatku">
            <DateInput value={dueDate} onCommit={setDueDate} className={field} />
          </Labeled>

          <fieldset className="sm:col-span-2 rounded-2xl border border-brand-100 bg-brand-50/40 p-3">
            <legend className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Už zaplatené</legend>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {(Object.keys(PAYMENT_KIND_LABELS) as BudgetPayment["kind"][]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPaidKind(k)}
                  aria-pressed={paidKind === k}
                  className={`px-3 py-1 rounded-full text-xs border transition-colors ${
                    paidKind === k ? "bg-brand-600 border-brand-600 text-white" : "bg-white border-slate-200 text-slate-600 hover:border-brand-300"
                  }`}
                >
                  {PAYMENT_KIND_LABELS[k]}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {moneyField("paid", paid, setPaid, "suma €")}
              <DateInput value={paidDate} onCommit={(v) => setPaidDate(v ?? today)} aria-label="Dátum platby" className={field} />
            </div>
          </fieldset>

          <div className="sm:col-span-2">
            <Labeled label="Úloha v checkliste">
              <select value={taskId ?? ""} onChange={(e) => setTaskId(e.target.value ? Number(e.target.value) : null)} className={field}>
                <option value="">— neprepojené —</option>
                {([["Na riešenie", false], ["Hotové", true]] as const).map(([label, done]) => {
                  const list = tasks.filter((t) => t.done === done);
                  return list.length ? (
                    <optgroup key={label} label={label}>
                      {list.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.done ? "✓ " : ""}
                          {t.title}
                        </option>
                      ))}
                    </optgroup>
                  ) : null;
                })}
              </select>
            </Labeled>
          </div>
          <div className="sm:col-span-2">
            <Labeled label="Poznámka">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                maxLength={4000}
                placeholder="Čo je v cene, podmienky zálohy…"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-200"
              />
            </Labeled>
          </div>
        </div>

        <div className="sticky bottom-0 flex justify-end gap-2 px-5 py-3 border-t border-slate-100 bg-white/95 backdrop-blur">
          <button type="button" onClick={onClose} className="h-10 px-4 rounded-xl text-sm text-slate-500 hover:bg-slate-100">
            Zrušiť
          </button>
          <button
            type="submit"
            disabled={!canSave}
            className="h-10 px-5 rounded-xl bg-gradient-to-r from-brand-500 to-brand-700 text-white text-sm font-semibold shadow-md shadow-brand-600/30 disabled:opacity-40"
          >
            {busy ? "Ukladám…" : "Pridať položku"}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</span>
      {children}
    </label>
  );
}
