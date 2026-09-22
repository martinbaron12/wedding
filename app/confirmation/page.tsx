"use client";

import { useState, type FormEvent } from "react";

import RsvpForm from "./RsvpForm";

const INVITE_CODE = "MN2026";

export default function ConfirmationPage() {
  const [code, setCode] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (code.trim().toUpperCase() === INVITE_CODE) {
      setUnlocked(true);
      setError(null);
    } else {
      setError("Kód nie je správny. Skontrolujte ho prosím na pozvánke.");
    }
  }

  return (
    <main className="flex-1 flex items-center justify-center px-6 py-20">
      <div className={`w-full ${unlocked ? "max-w-2xl" : "max-w-md"}`}>
        <div className="text-center mb-10">
          <p className="uppercase tracking-[0.35em] text-xs text-sky-600 mb-3">
            Potvrdenie účasti
          </p>
          <h1 className="font-serif text-4xl md:text-5xl text-sky-900">
            Maťko <span className="italic text-sky-500">&amp;</span> Peťka
          </h1>
          <div className="flex items-center justify-center gap-3 mt-4">
            <span className="h-px w-10 bg-sky-300" />
            <span className="text-sky-400">✦</span>
            <span className="h-px w-10 bg-sky-300" />
          </div>
        </div>

        {!unlocked ? (
          <form
            onSubmit={handleSubmit}
            className="p-8 rounded-2xl bg-white border border-sky-100 shadow-sm"
          >
            <label
              htmlFor="invite-code"
              className="block text-sm text-slate-700 mb-2"
            >
              Zadajte prosím kód z Vašej pozvánky:
            </label>
            <input
              id="invite-code"
              type="text"
              autoComplete="off"
              autoFocus
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                if (error) setError(null);
              }}
              placeholder="napr. MN2026"
              className="w-full px-4 py-3 rounded-xl border border-sky-200 bg-sky-50/50 text-slate-800 tracking-widest uppercase text-center focus:outline-none focus:ring-2 focus:ring-sky-400 focus:border-sky-400"
            />
            {error && (
              <p className="mt-3 text-sm text-rose-600 text-center">{error}</p>
            )}
            <button
              type="submit"
              className="mt-6 w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white uppercase tracking-widest text-sm transition-colors"
            >
              Pokračovať
            </button>
            <p className="mt-6 text-xs text-slate-500 text-center">
              Kód nájdete v spodnej časti Vašej pozvánky.
            </p>
          </form>
        ) : (
          <RsvpForm inviteCode={INVITE_CODE} />
        )}
      </div>
    </main>
  );
}
