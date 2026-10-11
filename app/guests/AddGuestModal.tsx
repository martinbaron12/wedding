"use client";

import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";

import { createGuest } from "@/app/actions/guests";
import type { GuestCategory, Invitation } from "@/db/schema";

import { CATEGORY_META, CATEGORY_ORDER } from "./categories";
import InvitationSelect from "./InvitationSelect";
import { useIsClient } from "./useIsClient";

type Props = {
  open: boolean;
  onClose: () => void;
  invitations: Invitation[];
};

/**
 * Modálne okno na pridanie nového hosťa.
 * Povinné polia: Meno + Pozvánka. Kategória je voliteľná.
 * Po úspešnom uložení: zavrie sa modal + router.refresh().
 */
export default function AddGuestModal({ open, onClose, invitations }: Props) {
  const [name, setName] = useState("");
  const [invitationId, setInvitationId] = useState("");
  const [category, setCategory] = useState<GuestCategory | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Client-only marker cez useSyncExternalStore — nahrádza pôvodný
  // useState + useEffect(setMounted) pattern (ESLint anti-pattern).
  const isClient = useIsClient();

  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  // Reset formulára pri každom otvorení. Používame „prev" pattern
  // namiesto useEffect + setState (react-hooks/set-state-in-effect).
  // Resetujeme len pri prechode zatvorené → otvorené.
  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setName("");
      setInvitationId("");
      setCategory(null);
      setError(null);
    }
  }

  // Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isPending) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isPending, onClose]);

  // No-scroll pozadia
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

    const trimmedName = name.trim();
    const trimmedInvitationId = invitationId.trim();

    if (!trimmedName) {
      setError("Meno je povinné.");
      return;
    }
    if (!trimmedInvitationId) {
      setError("Vyber pozvánku.");
      return;
    }

    startTransition(async () => {
      try {
        await createGuest({
          name: trimmedName,
          invitationId: trimmedInvitationId,
          category,
        });
        onClose();
        router.refresh();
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
      aria-labelledby="add-guest-title"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        onClick={() => !isPending && onClose()}
      />

      {/* Panel */}
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl shadow-brand-900/20 border border-brand-100"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-brand-100">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-slate-400">
              Nový hosť
            </p>
            <h2
              id="add-guest-title"
              className="font-serif text-2xl text-brand-900"
            >
              Pridať hosťa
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
              Meno <span className="text-red-500">*</span>
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              placeholder="napr. Jana Nováková"
              className="w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
            />
          </label>

          <label className="block">
            <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
              Pozvánka <span className="text-red-500">*</span>
            </span>
            {invitations.length === 0 ? (
              <div className="w-full px-3 py-2 rounded-lg border border-dashed border-amber-300 bg-amber-50 text-sm text-amber-800">
                Zatiaľ nie sú žiadne pozvánky.{" "}
                <a
                  href="/invitations"
                  className="underline underline-offset-2 hover:text-amber-900"
                >
                  Vytvor prvú →
                </a>
              </div>
            ) : (
              <InvitationSelect
                value={invitationId}
                onChange={setInvitationId}
                invitations={invitations}
                allowEmpty
                emptyLabel="— vyber pozvánku —"
                className="w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
              />
            )}
            <span className="mt-1 block text-[11px] text-slate-500">
              Skupinuje hostí pod jeden rodinný / spoločný RSVP kód.
            </span>
          </label>

          <label className="block">
            <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
              Kategória
            </span>
            <select
              value={category ?? ""}
              onChange={(e) =>
                setCategory(
                  e.target.value === ""
                    ? null
                    : (e.target.value as GuestCategory),
                )
              }
              className="w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
            >
              <option value="">Bez kategórie</option>
              {CATEGORY_ORDER.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_META[c].label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 bg-brand-50 border-t border-brand-100 rounded-b-3xl">
          <div className="text-xs">
            {error && <span className="text-red-600">{error}</span>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="px-4 py-2 rounded-lg border border-brand-200 text-slate-700 text-sm hover:bg-slate-100 disabled:opacity-50"
            >
              Zrušiť
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isPending ? "Pridávam…" : "Pridať hosťa"}
            </button>
          </div>
        </div>
      </form>
    </div>,
    document.body,
  );
}
