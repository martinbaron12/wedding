"use client";

import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";

import {
  createCategory,
  deleteCategory,
  reorderCategories,
  updateCategory,
} from "@/app/actions/guest-categories";
import type { GuestCategoryRow } from "@/db/schema";

import { CATEGORY_COLORS, type CategoryColor, isCategoryColor } from "./categories";
import { useCategories } from "./CategoriesContext";
import ConfirmDialog from "./ConfirmDialog";
import { useIsClient } from "./useIsClient";

const COLOR_KEYS = Object.keys(CATEGORY_COLORS) as CategoryColor[];

function pluralGuests(n: number): string {
  return n === 1 ? "hosť" : n >= 2 && n <= 4 ? "hostia" : "hostí";
}

/**
 * Tlačidlo „Kategórie" + modal na správu kategórií hostí svadby:
 * pridanie, premenovanie, farba, poradie, zmazanie.
 * `counts` = počet hostí v každej kategórii (kvôli potvrdeniu zmazania).
 */
export default function CategoriesButton({ counts }: { counts: Record<number, number> }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-brand-200 text-brand-700 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-brand-50 transition-colors"
      >
        <span aria-hidden="true">🏷️</span>
        <span>Kategórie</span>
      </button>
      {open && <CategoriesModal counts={counts} onClose={() => setOpen(false)} />}
    </>
  );
}

function CategoriesModal({
  counts,
  onClose,
}: {
  counts: Record<number, number>;
  onClose: () => void;
}) {
  const categories = useCategories();
  const isClient = useIsClient();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<GuestCategoryRow | null>(null);
  const [newLabel, setNewLabel] = useState("");
  const [newColor, setNewColor] = useState<CategoryColor>(
    () => COLOR_KEYS[categories.length % COLOR_KEYS.length],
  );

  function run(action: () => Promise<unknown>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      try {
        await action();
        after?.();
        router.refresh();
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Chyba pri ukladaní");
      }
    });
  }

  // Escape (keď nie je otvorené potvrdenie zmazania — to má vlastný)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isPending && !toDelete) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isPending, toDelete, onClose]);

  useEffect(() => {
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, []);

  if (!isClient) return null;

  function move(idx: number, dir: -1 | 1) {
    const ids = categories.map((c) => c.id);
    const j = idx + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[idx], ids[j]] = [ids[j], ids[idx]];
    run(() => reorderCategories(ids));
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const label = newLabel.trim();
    if (!label) {
      setError("Zadaj názov kategórie.");
      return;
    }
    run(
      () => createCategory(label, newColor),
      () => {
        setNewLabel("");
        setNewColor(COLOR_KEYS[(categories.length + 1) % COLOR_KEYS.length]);
      },
    );
  }

  const deleteCount = toDelete ? (counts[toDelete.id] ?? 0) : 0;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="categories-title"
    >
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        onClick={() => !isPending && onClose()}
      />

      <div className="relative w-full max-w-lg max-h-[90vh] flex flex-col bg-white rounded-3xl shadow-2xl shadow-brand-900/20 border border-brand-100">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-brand-100">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-slate-400">Hostia</p>
            <h2 id="categories-title" className="font-serif text-2xl text-brand-900">
              Kategórie
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            aria-label="Zavrieť"
            className="w-9 h-9 flex items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            ×
          </button>
        </div>

        <div className="px-6 py-4 overflow-y-auto space-y-2">
          {categories.length === 0 && (
            <p className="text-sm text-slate-500">Zatiaľ nemáš žiadne kategórie.</p>
          )}
          {categories.map((cat, idx) => (
            <CategoryRow
              key={`${cat.id}:${cat.label}:${cat.color}`}
              cat={cat}
              count={counts[cat.id] ?? 0}
              first={idx === 0}
              last={idx === categories.length - 1}
              disabled={isPending}
              onSave={(label, color) => run(() => updateCategory(cat.id, label, color))}
              onMove={(dir) => move(idx, dir)}
              onDelete={() => setToDelete(cat)}
            />
          ))}
        </div>

        <form onSubmit={handleAdd} className="px-6 py-4 border-t border-brand-100 space-y-3">
          <p className="text-xs uppercase tracking-wider text-slate-500">Nová kategória</p>
          <div className="flex items-center gap-2">
            <input
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              maxLength={60}
              placeholder="napr. Kolegovia z práce"
              className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
            />
            <button
              type="submit"
              disabled={isPending}
              className="px-4 py-2 rounded-full bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-60 transition-colors"
            >
              Pridať
            </button>
          </div>
          <ColorPicker value={newColor} onChange={setNewColor} />
          {error && (
            <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </form>
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        title="Zmazať kategóriu?"
        message={
          <>
            Kategória <strong>{toDelete?.label}</strong> sa zmaže.
            {deleteCount > 0
              ? ` ${deleteCount} ${pluralGuests(deleteCount)} v nej ostane bez kategórie.`
              : " Nie je v nej žiadny hosť."}
          </>
        }
        confirmLabel="Zmazať"
        variant="danger"
        isBusy={isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          const id = toDelete!.id;
          run(() => deleteCategory(id), () => setToDelete(null));
        }}
      />
    </div>,
    document.body,
  );
}

function CategoryRow({
  cat,
  count,
  first,
  last,
  disabled,
  onSave,
  onMove,
  onDelete,
}: {
  cat: GuestCategoryRow;
  count: number;
  first: boolean;
  last: boolean;
  disabled: boolean;
  onSave: (label: string, color: CategoryColor) => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
}) {
  const savedColor: CategoryColor = isCategoryColor(cat.color) ? cat.color : "slate";
  const [label, setLabel] = useState(cat.label);
  const [pickerOpen, setPickerOpen] = useState(false);

  function saveLabel() {
    const next = label.trim();
    if (!next) setLabel(cat.label);
    else if (next !== cat.label) onSave(next, savedColor);
  }

  const iconBtn =
    "w-8 h-8 flex items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div className="rounded-2xl border border-brand-100 bg-white/80 px-3 py-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPickerOpen((v) => !v)}
          aria-label="Zmeniť farbu"
          aria-expanded={pickerOpen}
          className="w-8 h-8 shrink-0 flex items-center justify-center rounded-full hover:bg-slate-100"
        >
          <span className={`w-4 h-4 rounded-full ${CATEGORY_COLORS[savedColor].dot}`} />
        </button>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onBlur={saveLabel}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          maxLength={60}
          aria-label="Názov kategórie"
          className="flex-1 min-w-0 px-2 py-1 rounded-lg border border-transparent hover:border-brand-100 focus:border-brand-200 text-sm text-slate-800 bg-transparent focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
        />
        <span className="shrink-0 text-xs text-slate-400 tabular-nums" title="Počet hostí">
          {count}
        </span>
        <button type="button" onClick={() => onMove(-1)} disabled={disabled || first} aria-label="Posunúť hore" className={iconBtn}>
          <Chevron up />
        </button>
        <button type="button" onClick={() => onMove(1)} disabled={disabled || last} aria-label="Posunúť dole" className={iconBtn}>
          <Chevron />
        </button>
        <button
          type="button"
          onClick={onDelete}
          disabled={disabled}
          aria-label="Zmazať kategóriu"
          className={`${iconBtn} hover:text-rose-600 hover:bg-rose-50`}
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M8.75 1A2.75 2.75 0 0 0 6 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 1 0 .23 1.482l.149-.022.841 10.518A2.75 2.75 0 0 0 7.596 19h4.807a2.75 2.75 0 0 0 2.742-2.53l.841-10.52.149.023a.75.75 0 0 0 .23-1.482A41.03 41.03 0 0 0 14 4.193V3.75A2.75 2.75 0 0 0 11.25 1h-2.5ZM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4ZM8.58 7.72a.75.75 0 0 0-1.5.06l.3 7.5a.75.75 0 1 0 1.5-.06l-.3-7.5Zm4.34.06a.75.75 0 1 0-1.5-.06l-.3 7.5a.75.75 0 1 0 1.5.06l.3-7.5Z"
              clipRule="evenodd"
            />
          </svg>
        </button>
      </div>
      {pickerOpen && (
        <div className="pt-2 pl-1">
          <ColorPicker
            value={savedColor}
            onChange={(c) => {
              setPickerOpen(false);
              if (c !== savedColor) onSave(label.trim() || cat.label, c);
            }}
          />
        </div>
      )}
    </div>
  );
}

function ColorPicker({
  value,
  onChange,
}: {
  value: CategoryColor;
  onChange: (c: CategoryColor) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Farba">
      {COLOR_KEYS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={c === value}
          title={CATEGORY_COLORS[c].name}
          onClick={() => onChange(c)}
          className={`w-7 h-7 flex items-center justify-center rounded-full ring-offset-2 transition-shadow ${
            c === value ? "ring-2 ring-brand-400" : "hover:ring-2 hover:ring-slate-200"
          }`}
        >
          <span className={`w-5 h-5 rounded-full ${CATEGORY_COLORS[c].dot}`} />
        </button>
      ))}
    </div>
  );
}

function Chevron({ up = false }: { up?: boolean }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={`w-4 h-4 ${up ? "rotate-180" : ""}`} aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
        clipRule="evenodd"
      />
    </svg>
  );
}
