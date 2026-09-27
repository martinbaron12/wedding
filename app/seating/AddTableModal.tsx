"use client";

import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";

import { createSeatingTable } from "@/app/actions/seating";
import { useIsClient } from "@/app/guests/useIsClient";
import type { SeatingTable } from "@/db/schema";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Callback po úspešnom vytvorení — SeatingBoard si dopne stôl do state-u
   *  optimisticky (bez router.refresh, aby nezmizli optimistické priradenia). */
  onCreated: (table: SeatingTable) => void;
  /** Default meno pre nový stôl (napr. „Stôl 3" podľa aktuálneho počtu). */
  defaultName?: string;
};

/**
 * Modálne okno na pridanie nového stola do zasadacieho poriadku.
 * Rovnaký vizuálny + a11y pattern ako `AddGuestModal` (portál na body,
 * Escape na zatvorenie, no-scroll pozadia, focus na prvý input).
 *
 * Prečo vlastný modal a nie zdieľaný komponent?
 *  - AddGuestModal má úplne inú množinu polí + validáciu
 *  - abstrakcia „univerzálny modal wrapper" by pridávala props ne-in-hodnotu
 *    na tento veľmi malý form (2 polia)
 *  - konzistencia UI je zabezpečená kopírovaním rovnakej hlavičky /
 *    footeru / triedy, čo je pri 2 modaloch v projekte úplne v poriadku
 */
export default function AddTableModal({
  open,
  onClose,
  onCreated,
  defaultName,
}: Props) {
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState<number>(8);
  const [error, setError] = useState<string | null>(null);

  const isClient = useIsClient();
  const [isPending, startTransition] = useTransition();

  // Reset formulára pri každom otvorení — „prev" pattern (bez useEffect+setState).
  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setName(defaultName ?? "");
      setCapacity(8);
      setError(null);
    }
  }

  // Escape na zatvorenie
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isPending) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isPending, onClose]);

  // No-scroll pozadia počas otvoreného modalu
  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, [open]);

  if (!open || !isClient) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmed = name.trim();
    if (!trimmed) {
      setError("Názov stola je povinný.");
      return;
    }
    if (!Number.isFinite(capacity) || capacity <= 0) {
      setError("Kapacita musí byť kladné číslo.");
      return;
    }

    startTransition(async () => {
      try {
        const created = await createSeatingTable({
          name: trimmed,
          capacity: Math.floor(capacity),
        });
        onCreated(created);
        onClose();
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Chyba pri ukladaní");
      }
    });
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-table-title"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        onClick={() => !isPending && onClose()}
      />

      {/* Panel */}
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-slate-400">
              Zasadací poriadok
            </p>
            <h2
              id="add-table-title"
              className="font-serif text-2xl text-sky-900"
            >
              Pridať stôl
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="w-9 h-9 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 text-xl disabled:opacity-50"
            aria-label="Zavrieť"
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-6 space-y-4">
          <label className="block">
            <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
              Názov stola <span className="text-red-500">*</span>
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              placeholder="napr. Mladomanželský, Stôl 1, Rodičia"
              maxLength={100}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-sky-300"
            />
            <span className="mt-1 block text-[11px] text-slate-500">
              Meno sa zobrazí ako titulok karty stola.
            </span>
          </label>

          <label className="block">
            <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
              Kapacita
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setCapacity((c) => Math.max(1, c - 1))}
                className="w-9 h-9 grid place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                disabled={capacity <= 1}
                aria-label="Znížiť kapacitu"
              >
                −
              </button>
              <input
                type="number"
                min={1}
                max={50}
                value={capacity}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n)) setCapacity(Math.max(1, Math.min(50, n)));
                }}
                className="w-20 text-center px-2 py-2 rounded-lg border border-slate-200 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-sky-300"
              />
              <button
                type="button"
                onClick={() => setCapacity((c) => Math.min(50, c + 1))}
                className="w-9 h-9 grid place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                disabled={capacity >= 50}
                aria-label="Zvýšiť kapacitu"
              >
                +
              </button>
              <span className="text-xs text-slate-500">osôb</span>
            </div>
            <span className="mt-1 block text-[11px] text-slate-500">
              Odporúčaný počet miest. Preplnenie ti UI iba zvýrazní, nezablokuje.
            </span>
          </label>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 bg-slate-50 border-t border-slate-200 rounded-b-2xl">
          <div className="text-xs">
            {error && <span className="text-red-600">{error}</span>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm hover:bg-slate-100 disabled:opacity-50"
            >
              Zrušiť
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-4 py-2 rounded-lg bg-sky-600 text-white text-sm font-medium hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isPending ? "Pridávam…" : "Pridať stôl"}
            </button>
          </div>
        </div>
      </form>
    </div>,
    document.body,
  );
}
