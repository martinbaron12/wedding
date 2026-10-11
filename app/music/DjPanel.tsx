"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { loginAction, logoutAction } from "@/app/actions/auth";

/**
 * Diskrétny DJ login panel v pravom dolnom rohu /music stránky.
 *
 * Bežní hostia (kamaráti, rodina) nemajú dôvod vidieť „DJ admin",
 * takže UI je skromné: malý 🎛 FAB → po kliknutí sa rozbalí inline
 * password form. Žiadny redirect na /login — DJ zadá heslo priamo
 * na /music a hneď vidí admin tlačidlá pri pesničkách.
 *
 * Autentikácia:
 *  - `loginAction(password)` validuje heslo voči env (DJ_PASSWORD
 *    alebo ADMIN_PASSWORD) a nastaví httpOnly cookie `wedding_auth`
 *  - po úspechu `router.refresh()` → server component `/music/page.tsx`
 *    znova prečíta cookie a predá `isDj=true` do MusicClient
 *  - admin tlačidlá pri pesničkách sa objavia bez full-page navigácie
 *
 * Rovnaká cookie sa dá použiť aj na admin stránky (ak heslo = admin),
 * takže ten istý panel vlastne slúži aj ako „admin quick-login", keby
 * organizátor zabudol otvoriť /login.
 */
export default function DjPanel({ isDj }: { isDj: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      try {
        const result = await loginAction(password.trim());
        if (result.ok) {
          setPassword("");
          setOpen(false);
          // Server component /music znova prečíta rolu z cookie a predá
          // isDj=true → admin tlačidlá sa zobrazia bez page reloadu.
          router.refresh();
        } else {
          setError(result.error);
        }
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Prihlásenie zlyhalo.");
      }
    });
  }

  function handleLogout() {
    startTransition(async () => {
      await logoutAction();
      // logoutAction robí redirect na "/" → netreba refresh.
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
            : "bg-white text-slate-600 border border-brand-100 hover:bg-brand-50"
        }`}
      >
        <span aria-hidden="true">🎛</span>
      </button>

      {/* Panel s login formom alebo logout tlačidlom */}
      {open && (
        <div
          role="dialog"
          aria-label="DJ režim"
          className="fixed bottom-20 right-4 z-40 w-[min(320px,calc(100vw-2rem))] rounded-3xl border border-brand-100 bg-white shadow-2xl shadow-brand-900/20 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-100 bg-brand-50">
            <div>
              <p className="text-[11px] uppercase tracking-widest text-slate-400">
                {isDj ? "Prihlásený ako DJ" : "DJ režim"}
              </p>
              <p className="font-serif text-lg text-brand-900 leading-tight">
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
                onClick={handleLogout}
                disabled={isPending}
                className="w-full px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200 transition-colors disabled:opacity-60"
              >
                {isPending ? "Odhlasujem…" : "Odhlásiť"}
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
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
                />
              </label>

              {error && (
                <p
                  role="alert"
                  className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isPending || !password.trim()}
                className="w-full px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed"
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
