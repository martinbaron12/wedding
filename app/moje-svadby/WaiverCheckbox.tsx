"use client";

import Link from "next/link";
import { useState } from "react";

/**
 * Súhlas so začatím plnenia pred platbou (checkbox pri „Zverejniť za …“).
 * Patrí do formulára `formId` cez atribút `form`. Keď nie je zaškrtnutý,
 * prehliadač pri odoslaní vyvolá `invalid` — jeho predvolenú bublinu
 * potlačíme a ukážeme vlastnú hlášku.
 */
export default function WaiverCheckbox({ formId }: { formId: string }) {
  const [error, setError] = useState(false);

  return (
    <div className="basis-full">
      <label className="flex items-start gap-2.5 text-xs text-slate-500 leading-relaxed">
        <input
          type="checkbox"
          name="waiver"
          form={formId}
          required
          aria-invalid={error}
          aria-describedby={error ? `${formId}-error` : undefined}
          onInvalid={(e) => {
            e.preventDefault();
            setError(true);
          }}
          onChange={(e) => e.target.checked && setError(false)}
          className={`mt-0.5 h-4 w-4 shrink-0 rounded border-brand-200 accent-amber-500 ${
            error ? "outline-2 outline-offset-2 outline-rose-400" : ""
          }`}
        />
        <span>
          Súhlasím so zverejnením stránky ihneď po zaplatení a beriem na vedomie, že tým strácam
          právo odstúpiť od zmluvy do 14 dní (
          <Link href="/obchodne-podmienky" target="_blank" className="underline">
            obchodné podmienky
          </Link>
          ).
        </span>
      </label>
      {error && (
        <p
          id={`${formId}-error`}
          role="alert"
          className="mt-2 ml-6.5 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
        >
          Pred platbou prosím potvrď súhlas vyššie.
        </p>
      )}
    </div>
  );
}
