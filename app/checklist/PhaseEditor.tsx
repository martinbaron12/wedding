"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import {
  DEFAULT_PHASES,
  MAX_DAYS_BEFORE,
  MAX_PHASES,
  cleanPhaseIcon,
  nearestPhase,
  newPhaseKey,
  phaseTiming,
  plural,
  type Phase,
} from "@/app/lib/checklist";

import PhaseIconPicker from "./PhaseIconPicker";

type Unit = "d" | "w" | "m" | "y";
type Side = "before" | "day" | "after";
type Row = { key: string; label: string; emoji: string; n: string; unit: Unit; side: Side };

const UNIT_DAYS: Record<Unit, number> = { d: 1, w: 7, m: 30, y: 365 };

function toRow(p: Phase): Row {
  const side: Side = p.daysBefore === 0 ? "day" : p.daysBefore > 0 ? "before" : "after";
  const abs = Math.abs(p.daysBefore);
  const unit: Unit = abs && abs % 365 === 0 ? "y" : abs && abs % 30 === 0 ? "m" : abs && abs % 7 === 0 ? "w" : "d";
  return { key: p.key, label: p.label, emoji: p.emoji, n: abs ? String(abs / UNIT_DAYS[unit]) : "", unit, side };
}

/** Počet dní pred svadbou, alebo null pri neplatnom čísle. */
function daysOf(r: Row): number | null {
  if (r.side === "day") return 0;
  const n = Number(r.n.replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return null;
  const d = Math.round(n * UNIT_DAYS[r.unit]);
  if (d > MAX_DAYS_BEFORE) return null;
  return r.side === "before" ? d : -d;
}

type Props = {
  phases: Phase[];
  /** Počet úloh v každej fáze — kvôli upozorneniu pri mazaní. */
  counts: Map<string, number>;
  onClose: () => void;
  onSave: (phases: Phase[]) => Promise<boolean>;
};

const field = "h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-200";

/** Úprava fáz checklistu: pridať, premenovať, termín, ikonka, zmazať. */
export default function PhaseEditor({ phases, counts, onClose, onSave }: Props) {
  const [rows, setRows] = useState<Row[]>(() => phases.map(toRow));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector("[aria-label^='Ikonka fázy']") && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const set = (key: string, patch: Partial<Row>) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const invalid = (r: Row) => !r.label.trim() || daysOf(r) === null || !cleanPhaseIcon(r.emoji);
  const anyInvalid = rows.length === 0 || rows.some(invalid);

  /** Kam sa presunú úlohy zmazaných fáz (rovnako ako na serveri). */
  const result = anyInvalid ? null : rows.map((r): Phase => ({ key: r.key, label: r.label.trim(), emoji: r.emoji, daysBefore: daysOf(r)! }));
  const removed = phases.filter((p) => !rows.some((r) => r.key === p.key) && (counts.get(p.key) ?? 0) > 0);

  const add = () => {
    const last = rows.at(-1);
    setRows((list) => [...list, { key: newPhaseKey(), label: "", emoji: "✨", n: "2", unit: "w", side: last?.side === "after" ? "after" : "before" }]);
    requestAnimationFrame(() => {
      const inputs = document.querySelectorAll<HTMLInputElement>("[data-phase-label]");
      inputs[inputs.length - 1]?.focus();
    });
  };

  const save = async () => {
    if (!result || busy) return;
    setBusy(true);
    const ok = await onSave(result);
    setBusy(false);
    if (ok) onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label="Fázy checklistu">
      <button aria-label="Zavrieť" onClick={onClose} className="absolute inset-0 bg-brand-950/30 backdrop-blur-[2px] cl-in" />
      <div className="cl-pop relative w-full sm:max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 bg-gradient-to-br from-brand-50 to-white rounded-t-3xl">
          <div>
            <span className="text-[11px] uppercase tracking-[0.25em] text-slate-400">Checklist</span>
            <h2 className="font-serif text-2xl text-brand-900">Fázy prípravy</h2>
            <p className="text-sm text-slate-500 mt-0.5">Pomenuj si ich po svojom a nastav, kedy majú byť hotové. Poradie sa riadi termínom.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Zavrieť" className="w-8 h-8 shrink-0 rounded-full text-slate-400 hover:bg-white hover:text-slate-700">
            ✕
          </button>
        </div>

        <ul className="flex-1 overflow-y-auto px-5 py-2 divide-y divide-slate-100">
          {rows.map((r) => {
            const days = daysOf(r);
            const n = counts.get(r.key) ?? 0;
            return (
              <li key={r.key} className="py-3 grid grid-cols-[auto_1fr_auto] sm:grid-cols-[auto_1fr_auto_auto] items-center gap-2">
                <PhaseIconPicker
                  icon={r.emoji}
                  phaseLabel={r.label || "nová fáza"}
                  onPick={(emoji) => set(r.key, { emoji })}
                  className="w-10 h-10 rounded-full bg-brand-50 border border-brand-100 text-xl flex items-center justify-center hover:scale-110 transition-transform"
                >
                  {r.emoji}
                </PhaseIconPicker>
                <div className="min-w-0">
                  <input
                    data-phase-label
                    value={r.label}
                    onChange={(e) => set(r.key, { label: e.target.value })}
                    maxLength={60}
                    placeholder="Názov fázy, napr. Rozlúčka so slobodou"
                    aria-invalid={!r.label.trim()}
                    className={`${field} w-full ${!r.label.trim() ? "border-rose-300" : ""}`}
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    {days === null ? <span className="text-rose-600">Zadaj počet (najviac {MAX_DAYS_BEFORE} dní)</span> : phaseTiming(days)}
                    {n > 0 && ` · ${n} ${plural(n, "úloha", "úlohy", "úloh")}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRows((list) => list.filter((x) => x.key !== r.key))}
                  disabled={rows.length === 1}
                  aria-label={`Zmazať fázu ${r.label}`}
                  title="Zmazať fázu"
                  className="sm:order-last w-9 h-9 rounded-full text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                >
                  🗑
                </button>
                <div className="col-span-3 sm:col-span-1 flex items-center gap-1.5">
                  {r.side !== "day" && (
                    <input
                      value={r.n}
                      onChange={(e) => set(r.key, { n: e.target.value })}
                      inputMode="numeric"
                      aria-label="Počet"
                      aria-invalid={days === null}
                      className={`${field} w-14 text-right tabular-nums ${days === null ? "border-rose-300" : ""}`}
                    />
                  )}
                  <select
                    value={r.side === "day" ? "day" : `${r.unit}-${r.side}`}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === "day") set(r.key, { side: "day" });
                      else {
                        const [unit, side] = v.split("-") as [Unit, Side];
                        set(r.key, { unit, side, n: r.side === "day" ? "1" : r.n });
                      }
                    }}
                    aria-label="Termín"
                    className={field}
                  >
                    <option value="d-before">dní pred</option>
                    <option value="w-before">týždňov pred</option>
                    <option value="m-before">mesiacov pred</option>
                    <option value="y-before">rokov pred</option>
                    <option value="day">v deň svadby</option>
                    <option value="d-after">dní po</option>
                    <option value="w-after">týždňov po</option>
                    <option value="m-after">mesiacov po</option>
                  </select>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="px-5 pb-1">
          <button
            type="button"
            onClick={add}
            disabled={rows.length >= MAX_PHASES}
            className="w-full h-10 rounded-xl border-2 border-dashed border-brand-200 text-brand-700 text-sm font-semibold hover:border-brand-400 hover:bg-brand-50 disabled:opacity-40"
          >
            + Pridať fázu
          </button>
          {removed.length > 0 && result && (
            <p className="mt-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              {removed.map((p) => `Úlohy z „${p.label}“ sa presunú do „${nearestPhase(result, p.daysBefore).label}“.`).join(" ")}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 mt-2 border-t border-slate-100">
          <button type="button" onClick={() => setRows(DEFAULT_PHASES.map(toRow))} className="text-xs text-slate-500 hover:text-brand-700 underline underline-offset-2">
            Obnoviť predvolené fázy
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="h-10 px-4 rounded-xl text-sm text-slate-500 hover:bg-slate-100">
              Zrušiť
            </button>
            <button
              type="button"
              onClick={save}
              disabled={!result || busy}
              className="h-10 px-5 rounded-xl bg-gradient-to-r from-brand-500 to-brand-700 text-white text-sm font-semibold shadow-md shadow-brand-600/30 disabled:opacity-40"
            >
              {busy ? "Ukladám…" : "Uložiť fázy"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
