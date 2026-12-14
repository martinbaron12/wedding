"use client";

import { useState, useTransition } from "react";

import { createWeddingAction } from "@/app/actions/account";
import { slugProblem, slugify } from "@/app/lib/slug";

const inputClass =
  "w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300";
const labelClass = "block text-xs uppercase tracking-wider text-slate-500 mb-1";

/**
 * Názov + adresa (subdoména). Adresu navrhujeme z názvu, kým ju
 * používateľ sám neupraví. Pri úspechu server action presmeruje
 * do administrácie novej svadby.
 */
export default function CreateWeddingForm({
  baseHost,
  planner,
}: {
  baseHost: string;
  /** Plánovač v tomto prehliadači (/planovac) — ponúkne sa presun do novej svadby. */
  planner?: { tasks: number; items: number } | null;
}) {
  const [importPlanner, setImportPlanner] = useState(true);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const effectiveSlug = slugTouched ? slug : slugify(name);
  const slugHint = effectiveSlug ? slugProblem(effectiveSlug) : null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      try {
        const result = await createWeddingAction(name, effectiveSlug, Boolean(planner) && importPlanner);
        if (result && !result.ok) setError(result.error);
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Svadbu sa nepodarilo vytvoriť.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-4">
      <label className="block">
        <span className={labelClass}>Názov svadby</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Peťka & Maťko"
          maxLength={255}
          className={inputClass}
        />
      </label>

      <label className="block">
        <span className={labelClass}>Adresa stránky</span>
        <div className="flex items-center rounded-lg border border-brand-100 bg-white focus-within:ring-2 focus-within:ring-brand-300">
          <input
            value={effectiveSlug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value.toLowerCase());
            }}
            placeholder="petka-matko"
            maxLength={40}
            className="min-w-0 flex-1 px-3 py-2 rounded-l-lg text-sm text-slate-800 bg-transparent focus:outline-none"
          />
          <span className="pr-3 text-sm text-slate-400 whitespace-nowrap">.{baseHost}</span>
        </div>
        {slugHint && <span className="block mt-1 text-xs text-amber-700">{slugHint}</span>}
      </label>

      {planner && (
        <label className="flex items-start gap-2.5 rounded-lg border border-brand-100 bg-brand-50/60 px-3 py-2.5 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={importPlanner}
            onChange={(e) => setImportPlanner(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[var(--color-brand-600)]"
          />
          <span>
            Preniesť checklist a rozpočet z plánovača
            <span className="block text-xs text-slate-500">
              Úlohy ({planner.tasks}) a položky rozpočtu ({planner.items}) sa presunú do novej svadby.
            </span>
          </span>
        </label>
      )}

      {error && (
        <div
          role="alert"
          className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
        >
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={isPending || !name.trim() || Boolean(slugHint) || !effectiveSlug}
        className="w-full px-4 py-2.5 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isPending ? "Zakladám svadbu…" : "Vytvoriť svadbu"}
      </button>
    </form>
  );
}
