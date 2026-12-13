"use client";

import { useState } from "react";

/**
 * Tlačidlo „Zrušiť odporúčaný plán“ s potvrdením priamo na mieste
 * (checklist aj rozpočet).
 */
export default function RemoveTemplate({
  count,
  label,
  question,
  note,
  onConfirm,
}: {
  /** Koľko záznamov sa zmaže; 0 = tlačidlo sa neukáže. */
  count: number;
  label: string;
  question: string;
  note: string;
  onConfirm: () => Promise<void>;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (count === 0) return null;

  if (!asking) {
    return (
      <button
        onClick={() => setAsking(true)}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm text-slate-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
      >
        ↺ {label}
      </button>
    );
  }

  return (
    <div role="alertdialog" aria-label={question} className="cl-in w-full max-w-lg rounded-2xl bg-white border border-rose-200 shadow-lg shadow-rose-500/10 p-4 text-left">
      <p className="font-semibold text-slate-800">{question}</p>
      <p className="mt-1 text-sm text-slate-500">{note}</p>
      <div className="mt-3 flex justify-end gap-2">
        <button onClick={() => setAsking(false)} disabled={busy} className="px-3 py-1.5 rounded-lg text-sm text-slate-600 hover:bg-slate-100">
          Nechať tak
        </button>
        <button
          onClick={async () => {
            setBusy(true);
            await onConfirm();
            setBusy(false);
            setAsking(false);
          }}
          disabled={busy}
          className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60"
        >
          {busy ? "Mažem…" : `Áno, zmazať ${count}`}
        </button>
      </div>
    </div>
  );
}
