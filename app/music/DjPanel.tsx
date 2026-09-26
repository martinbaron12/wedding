"use client";

import { useState, useTransition } from "react";

/**
 * Diskrétny DJ login panel v pravom dolnom rohu obrazovky.
 *
 * Prečo je diskrétny (malý button, nie viditeľný veľký CTA):
 * bežní hostia (kamaráti, rodina) nemajú dôvod vidieť „DJ admin".
 * DJ si otvorí stránku, klikne na ikonu 🎛, zadá heslo → zobrazia sa
 * admin tlačidlá pri každej pesničke.
 *
 * Heslo sa NEUKLADÁ nikam okrem localStorage prehliadača (client-only)
 * a posiela sa ako parameter každej admin server action, kde ho server
 * validuje voči env `DJ_PASSWORD`.
 */
export default function DjPanel({
  isDj,
  onLogin,
  onLogout,
}: {
  isDj: boolean;
  onLogin: (password: string) => Promise<boolean>;
  onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const ok = await onLogin(password.trim());
      if (ok) {
        setPassword("");
        setOpen(false);
      } else {
        setError("Nesprávne heslo.");
      }
    });
  }

  return (
    <>
      {/* Fixný FAB toggle vpravo dole */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={isDj ? "Otvoriť DJ menu" : "Prihlásiť sa ako DJ"}
        className={`fixed bottom-4 right-4 z-40 w-12 h-12 rounded-full flex items-center justify-center text-xl shadow-lg transition-all active:scale-95 ${
          isDj
            ? "bg-emerald-600 text-white hover:bg-emerald-700 ring-4 ring-emerald-200"
            : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
        }`}
      >
        <span aria-hidden="true">🎛</span>
      </button>

      {/* Panel s login formom alebo logout tlačidlom */}
      {open && (
        <div
          role="dialog"
          aria-label="DJ režim"
          className="fixed bottom-20 right-4 z-40 w-[min(320px,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-100 bg-slate-50">
            <div>
              <p className="text-[11px] uppercase tracking-widest text-slate-400">
                {isDj ? "Prihlásený ako DJ" : "DJ režim"}
              </p>
              <p className="font-serif text-lg text-sky-900 leading-tight">
                {isDj ? "🎛 DJ ovládanie" : "🎛 Prihlásenie"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Zavrieť"
              className="w-8 h-8 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
            >
              ×
            </button>
          </div>

          {isDj ? (
            <div className="p-4 space-y-3">
              <p className="text-sm text-slate-600">
                Pri každej pesničke máš teraz zelený riadok s admin akciami:
                <span className="whitespace-nowrap"> ✅ Zahrané</span>,{" "}
                <span className="whitespace-nowrap">🚫 Nezahrám</span>,{" "}
                <span className="whitespace-nowrap">↩ Späť do fronty</span>,{" "}
                <span className="whitespace-nowrap">🗑 Zmazať</span>.
              </p>
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  setOpen(false);
                }}
                className="w-full px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200 transition-colors"
              >
                Odhlásiť
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-4 space-y-3">
              <label className="block">
                <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
                  Heslo
                </span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoFocus
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-sky-300"
                />
              </label>

              {error && <p className="text-xs text-red-600">{error}</p>}

              <button
                type="submit"
                disabled={isPending || !password.trim()}
                className="w-full px-4 py-2 rounded-lg bg-sky-600 text-white text-sm font-medium hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isPending ? "Overujem…" : "Prihlásiť sa"}
              </button>

              <p className="text-[11px] text-slate-400 text-center">
                Heslo dostal DJ od organizátorov svadby.
              </p>
            </form>
          )}
        </div>
      )}
    </>
  );
}
