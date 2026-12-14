"use client";

import { useState } from "react";

import AddInvitationModal, { type GuestOption } from "./AddInvitationModal";

/**
 * Rovnaká štruktúra ako `AddGuestButton` — tlačidlo + kontrolovaný modal.
 */
export default function AddInvitationButton({ guests }: { guests: GuestOption[] }) {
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
        <span>Pridať pozvánku</span>
      </button>

      <AddInvitationModal open={open} onClose={() => setOpen(false)} guests={guests} />
    </>
  );
}
