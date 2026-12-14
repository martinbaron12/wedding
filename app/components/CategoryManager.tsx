"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import Picker from "./Picker";
import EmojiPicker from "@/app/components/EmojiPicker";
import {
  CATEGORY_COLORS,
  COLOR_STYLES,
  DEFAULT_CATEGORIES,
  MAX_CATEGORIES,
  categoryOf,
  newCategoryKey,
  plural,
  type CategoryDef,
} from "@/app/lib/checklist";

type Props = {
  categories: CategoryDef[];
  /** Koľko vecí (úloh / položiek) je v ktorej kategórii — kvôli presunu pri mazaní. */
  counts: Map<string, number>;
  /** „položka“ / „úloha“ — do hlášok. */
  noun: [string, string, string];
  onClose: () => void;
  onSave: (categories: CategoryDef[], moves: Record<string, string>) => Promise<boolean>;
};

const field = "h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-200";

/** Správa kategórií: pridať, premenovať, ikonka, farba, poradie, zmazať (s presunom). */
export default function CategoryManager({ categories, counts, noun, onClose, onSave }: Props) {
  const [rows, setRows] = useState<CategoryDef[]>(() => categories.map(({ key, label, emoji, color }) => ({ key, label, emoji, color })));
  /** Zmazané kategórie, ktoré niečo obsahujú → kam sa obsah presunie. */
  const [moves, setMoves] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector("[aria-label^='Výber ikonky']") && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const set = (key: string, patch: Partial<CategoryDef>) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const move = (i: number, d: -1 | 1) =>
    setRows((list) => {
      const j = i + d;
      if (j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const removed = categories.filter((c) => !rows.some((r) => r.key === c.key) && (counts.get(c.key) ?? 0) > 0);
  const targetOf = (key: string) => (moves[key] && rows.some((r) => r.key === moves[key]) ? moves[key] : rows.length ? categoryOf(rows, key).key : "");
  const valid = rows.length > 0 && rows.every((r) => r.label.trim());

  const add = () => {
    const used = new Set(rows.map((r) => r.color));
    const color = CATEGORY_COLORS.find((c) => !used.has(c)) ?? "slate";
    setRows((list) => [...list, { key: newCategoryKey(), label: "", emoji: "🏷️", color }]);
    requestAnimationFrame(() => {
      const inputs = document.querySelectorAll<HTMLInputElement>("[data-category-label]");
      inputs[inputs.length - 1]?.focus();
    });
  };

  const save = async () => {
    if (!valid || busy) return;
    setBusy(true);
    const finalMoves = Object.fromEntries(removed.map((c) => [c.key, targetOf(c.key)]));
    const ok = await onSave(
      rows.map((r) => ({ ...r, label: r.label.trim() })),
      finalMoves,
    );
    setBusy(false);
    if (ok) onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label="Kategórie">
      <button aria-label="Zavrieť" onClick={onClose} className="absolute inset-0 bg-brand-950/30 backdrop-blur-[2px] cl-in" />
      <div className="cl-pop relative w-full sm:max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 bg-gradient-to-br from-brand-50 to-white rounded-t-3xl">
          <div>
            <span className="text-[11px] uppercase tracking-[0.25em] text-slate-400">Checklist a rozpočet</span>
            <h2 className="font-serif text-2xl text-brand-900">Kategórie</h2>
            <p className="text-sm text-slate-500 mt-0.5">Spoločné pre úlohy aj výdavky. Pridaj vlastné, premenuj, prefarbi alebo zmaž.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Zavrieť" className="w-8 h-8 shrink-0 rounded-full text-slate-400 hover:bg-white hover:text-slate-700">
            ✕
          </button>
        </div>

        <ul className="flex-1 overflow-y-auto px-5 py-2 divide-y divide-slate-100">
          {rows.map((r, i) => {
            const n = counts.get(r.key) ?? 0;
            return (
              <li key={r.key} className="py-3 grid grid-cols-[auto_1fr_auto] items-center gap-2">
                <EmojiPicker
                  icon={r.emoji}
                  name={r.label || "nová kategória"}
                  onPick={(emoji) => set(r.key, { emoji })}
                  title="Zmeniť ikonku"
                  className={`w-10 h-10 rounded-xl border text-xl flex items-center justify-center hover:scale-110 transition-transform ${COLOR_STYLES[r.color].chip}`}
                >
                  {r.emoji}
                </EmojiPicker>
                <div className="min-w-0">
                  <input
                    data-category-label
                    value={r.label}
                    onChange={(e) => set(r.key, { label: e.target.value })}
                    maxLength={40}
                    placeholder="Názov, napr. Rozlúčka so slobodou"
                    aria-invalid={!r.label.trim()}
                    className={`${field} w-full ${!r.label.trim() ? "border-rose-300" : ""}`}
                  />
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    {CATEGORY_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => set(r.key, { color: c })}
                        aria-label={`Farba ${c}`}
                        aria-pressed={r.color === c}
                        className={`w-5 h-5 rounded-full ${COLOR_STYLES[c].swatch} transition-transform hover:scale-125 ${r.color === c ? "ring-2 ring-offset-1 ring-brand-500" : ""}`}
                      />
                    ))}
                    {n > 0 && (
                      <span className="ml-1 text-[11px] text-slate-400">
                        {n} {plural(n, ...noun)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center">
                  <div className="flex flex-col">
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Posunúť vyššie" className="w-7 h-5 text-xs text-slate-400 hover:text-brand-700 disabled:opacity-25">
                      ▲
                    </button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Posunúť nižšie" className="w-7 h-5 text-xs text-slate-400 hover:text-brand-700 disabled:opacity-25">
                      ▼
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRows((list) => list.filter((x) => x.key !== r.key))}
                    disabled={rows.length === 1}
                    aria-label={`Zmazať kategóriu ${r.label}`}
                    title="Zmazať kategóriu"
                    className="w-9 h-9 rounded-full text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                  >
                    🗑
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="px-5 pb-1 grid gap-2">
          <button
            type="button"
            onClick={add}
            disabled={rows.length >= MAX_CATEGORIES}
            className="w-full h-10 rounded-xl border-2 border-dashed border-brand-200 text-brand-700 text-sm font-semibold hover:border-brand-400 hover:bg-brand-50 disabled:opacity-40"
          >
            + Pridať kategóriu
          </button>
          {removed.map((c) => {
            const n = counts.get(c.key) ?? 0;
            return (
              <div key={c.key} className="flex flex-wrap items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                <span>
                  {c.emoji} „{c.label}“ – {n} {plural(n, ...noun)} presunúť do:
                </span>
                <Picker
                  value={targetOf(c.key)}
                  onChange={(v) => v && setMoves((m) => ({ ...m, [c.key]: v }))}
                  options={rows.map((r) => ({ value: r.key, label: r.label || "(bez názvu)", emoji: r.emoji }))}
                  ariaLabel={`Presunúť z ${c.label} do`}
                  className="h-8 rounded-lg border border-amber-300 bg-white px-2 text-xs"
                />
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 mt-2 border-t border-slate-100">
          <button type="button" onClick={() => setRows(DEFAULT_CATEGORIES.map((c) => ({ ...c })))} className="text-xs text-slate-500 hover:text-brand-700 underline underline-offset-2">
            Obnoviť predvolené kategórie
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="h-10 px-4 rounded-xl text-sm text-slate-500 hover:bg-slate-100">
              Zrušiť
            </button>
            <button
              type="button"
              onClick={save}
              disabled={!valid || busy}
              className="h-10 px-5 rounded-xl bg-gradient-to-r from-brand-500 to-brand-700 text-white text-sm font-semibold shadow-md shadow-brand-600/30 disabled:opacity-40"
            >
              {busy ? "Ukladám…" : "Uložiť kategórie"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
