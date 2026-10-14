"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { resetGuestRsvp } from "@/app/actions/guests";

import ConfirmDialog from "./ConfirmDialog";

/**
 * Malé tlačidlo „↺" — admin zruší odoslané RSVP hosťa (po potvrdení).
 * Používa sa v /guests aj v rozbalenej pozvánke v /invitations.
 */
export default function ResetRsvpButton({
  guestId,
  guestName,
}: {
  guestId: number;
  guestName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleReset() {
    setError(null);
    startTransition(async () => {
      try {
        await resetGuestRsvp(guestId);
        setOpen(false);
        router.refresh();
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Reset sa nepodaril.");
      }
    });
  }

  return (
    <>
      <button
        type="button"
        data-row-action
        onClick={() => setOpen(true)}
        title="Resetovať RSVP"
        aria-label={`Resetovať RSVP pre ${guestName}`}
        className="inline-flex items-center justify-center w-6 h-6 rounded-full border border-slate-200 bg-white text-slate-500 text-xs hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 transition-colors"
      >
        ↺
      </button>

      <ConfirmDialog
        open={open}
        title="Resetovať RSVP?"
        variant="danger"
        confirmLabel="Resetovať"
        cancelLabel="Zrušiť"
        isBusy={isPending}
        onCancel={() => setOpen(false)}
        onConfirm={handleReset}
        message={
          <>
            Odpovede hosťa <strong className="text-slate-800">{guestName}</strong>{" "}
            (účasť, jedlo, pieseň, odkaz, vlastné otázky) sa vymažú a hosť bude znova čakať na
            odpoveď. Formulár potom môže vyplniť nanovo.
            {error && <span className="block mt-2 text-rose-600">{error}</span>}
          </>
        }
      />
    </>
  );
}
