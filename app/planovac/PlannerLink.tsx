"use client";

import { useState } from "react";

import { forgetPlannerAction } from "@/app/actions/planner";

/**
 * Súkromný odkaz na plánovač — kto ho má, plánovač vidí a upravuje.
 * Plánovač je inak iba v cookie tohto prehliadača.
 */
export default function PlannerLink({ token }: { token: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const url = typeof window === "undefined" ? "" : `${window.location.origin}/planovac/obnovit?k=${token}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* schránka nedostupná — odkaz je v poli na ručné skopírovanie */
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-full border border-brand-200 bg-white/80 text-sm font-medium text-brand-800 hover:bg-white transition-colors"
      >
        <span aria-hidden="true">🔗</span>
        <span className="hidden sm:inline">Môj odkaz</span>
      </button>
      {open && (
        <div className="fixed left-4 right-4 top-16 sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:w-[22rem] z-50 rounded-2xl bg-white border border-brand-100 shadow-xl p-4 space-y-3 text-sm">
          <p className="text-slate-600 leading-relaxed">
            Plánovač je uložený v tomto prehliadači. Cez tento <strong>súkromný odkaz</strong> ho otvoríš na inom zariadení alebo ho
            pošleš partnerovi. Kto odkaz má, môže plánovač upravovať.
          </p>
          <div className="flex gap-2">
            <input readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Súkromný odkaz na plánovač" className="min-w-0 flex-1 h-9 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs text-slate-700" />
            <button type="button" onClick={copy} className="shrink-0 px-3 h-9 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700">
              {copied ? "Skopírované ✓" : "Kopírovať"}
            </button>
          </div>
          <form action={forgetPlannerAction} className="pt-1 border-t border-slate-100">
            <button type="submit" className="text-xs text-slate-400 hover:text-rose-600">
              Odpojiť plánovač z tohto prehliadača
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
