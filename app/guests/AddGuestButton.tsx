"use client";

import { useState } from "react";

import type { Invitation } from "@/db/schema";

import AddGuestModal from "./AddGuestModal";

/**
 * Tlačidlo „+ Pridať hosťa" + modálne okno v jednom komponente.
 * Klient je potrebný lebo modal drží open/close state.
 *
 * `invitations` prichádzajú zo servera (page.tsx) — modal ich potrebuje
 * na dropdown výber pozvánky pre nového hosťa.
 */
export default function AddGuestButton({
  invitations,
}: {
  invitations: Invitation[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-brand-600 text-white text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-brand-700 transition-colors"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="w-4 h-4"
          aria-hidden="true"
        >
          <path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" />
        </svg>
        <span>Pridať hosťa</span>
      </button>

      <AddGuestModal
        open={open}
        onClose={() => setOpen(false)}
        invitations={invitations}
      />
    </>
  );
}
