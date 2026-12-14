"use client";

import Picker from "@/app/components/Picker";
import type { ReactNode } from "react";

/**
 * Spoločné drobnosti pre admin editory (/editor, /editor/potvrdenie):
 * polia formulára, panely, tlačidlá na posúvanie a práca so zoznamami.
 */

/* ---------- pomocné funkcie pre polia ---------- */

export function move<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const target = index + dir;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}
export function replaceAt<T>(list: T[], index: number, value: T): T[] {
  return list.map((x, i) => (i === index ? value : x));
}
export function removeAt<T>(list: T[], index: number): T[] {
  return list.filter((_, i) => i !== index);
}

/* ---------- štýly ---------- */

export const inputClass =
  "w-full px-3 py-2 rounded-xl border border-brand-100 bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300 focus:border-brand-300";
export const iconButton =
  "w-7 h-7 shrink-0 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-30 disabled:hover:bg-transparent text-sm";
export const addButton =
  "px-3 py-1.5 rounded-full border border-dashed border-brand-300 text-brand-700 text-xs font-medium hover:bg-brand-50";

/* ---------- drobné UI ---------- */

export function Panel({ children }: { children: ReactNode }) {
  return (
    <div className="p-4 rounded-2xl bg-white/90 backdrop-blur border border-white shadow-sm shadow-brand-500/10">
      {children}
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-3">
      <p className="font-serif text-lg text-brand-900 border-b border-brand-100 pb-1">{title}</p>
      {children}
    </div>
  );
}

export function Label({ text, children, className = "" }: { text: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-xs font-medium text-slate-500 mb-1">{text}</span>
      {children}
    </label>
  );
}

export function TextField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
}) {
  return (
    <Label text={label}>
      <input type="text" value={value} onChange={(e) => onChange(e.target.value)} className={inputClass} />
      {hint && <span className="block text-xs text-slate-400 mt-1">{hint}</span>}
    </Label>
  );
}

export function AreaField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
}) {
  return (
    <Label text={label}>
      <textarea value={value} rows={4} onChange={(e) => onChange(e.target.value)} className={`${inputClass} resize-y`} />
      {hint && <span className="block text-xs text-slate-400 mt-1">{hint}</span>}
    </Label>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Record<T, string>;
  onChange: (v: T) => void;
}) {
  return (
    <Label text={label}>
      <Picker
        value={value}
        onChange={(v) => v !== null && onChange(v)}
        options={(Object.keys(options) as T[]).map((k) => ({ value: k, label: options[k] }))}
        ariaLabel={label}
        className={`${inputClass} w-full`}
      />
    </Label>
  );
}

export function RowButtons({
  isFirst,
  isLast,
  onMove,
  onDelete,
}: {
  isFirst: boolean;
  isLast: boolean;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
}) {
  return (
    <span className="flex shrink-0">
      <button type="button" className={iconButton} disabled={isFirst} onClick={() => onMove(-1)} title="Vyššie">
        ↑
      </button>
      <button type="button" className={iconButton} disabled={isLast} onClick={() => onMove(1)} title="Nižšie">
        ↓
      </button>
      <button type="button" className={`${iconButton} hover:!bg-rose-50 hover:!text-rose-600`} onClick={onDelete} title="Odstrániť">
        ✕
      </button>
    </span>
  );
}
