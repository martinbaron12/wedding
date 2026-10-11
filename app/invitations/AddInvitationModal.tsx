"use client";

import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";

import { createInvitation } from "@/app/actions/invitations";
import { useIsClient } from "@/app/guests/useIsClient";

type Props = {
  open: boolean;
  onClose: () => void;
};

/**
 * Modal na pridanie novej pozvánky. Rovnaký pattern ako AddGuestModal —
 * portál cez document.body, escape na zavretie, prev-state pattern na
 * reset formulára pri otváraní.
 */
export default function AddInvitationModal({ open, onClose }: Props) {
  const [inviteCode, setInviteCode] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const isClient = useIsClient();

  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setInviteCode("");
      setName("");
      setError(null);
    }
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isPending) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isPending, onClose]);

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

    const trimmedCode = inviteCode.trim();
    if (!trimmedCode) {
      setError("Kód pozvánky je povinný.");
      return;
    }

    startTransition(async () => {
      try {
        await createInvitation({
          inviteCode: trimmedCode,
          name: name.trim(),
        });
        onClose();
        router.refresh();
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Chyba pri ukladaní.");
      }
    });
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-inv-title"
    >
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        onClick={() => !isPending && onClose()}
      />

      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl shadow-brand-900/20 border border-brand-100"
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-brand-100">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-slate-400">
              Nová pozvánka
            </p>
            <h2
              id="add-inv-title"
              className="font-serif text-2xl text-brand-900"
            >
              Pridať pozvánku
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

        <div className="px-6 py-6 space-y-4">
          <label className="block">
            <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
              Kód pozvánky <span className="text-red-500">*</span>
            </span>
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              autoFocus
              placeholder="napr. novakovci"
              maxLength={32}
              className="w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white font-mono focus:outline-none focus:ring-2 focus:ring-brand-300"
            />
            <span className="mt-1 block text-[11px] text-slate-500">
              Používa sa v URL potvrdenia. Musí byť unikátny naprieč
              pozvánkami.
            </span>
          </label>

          <label className="block">
            <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
              Meno rodiny / skupiny
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="napr. Novákovci"
              maxLength={255}
              className="w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
            />
            <span className="mt-1 block text-[11px] text-slate-500">
              Voliteľné — pomôže vám odlíšiť pozvánky v zozname.
            </span>
          </label>
        </div>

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
              {isPending ? "Pridávam…" : "Pridať pozvánku"}
            </button>
          </div>
        </div>
      </form>
    </div>,
    document.body,
  );
}
