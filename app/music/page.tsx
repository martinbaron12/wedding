import Link from "next/link";

import { getSongs } from "@/app/actions/music";
import { getCurrentRole } from "@/app/lib/auth";

import MusicClient from "./MusicClient";

export const metadata = {
  title: "Playlist · Maťko & Peťka",
  description:
    "Verejný svadobný playlist — pridaj svoju obľúbenú pesničku a hlasuj za tie, ktoré chceš počuť.",
};

// Vždy chceme fresh dáta (počty lajkov, statusy) — bez cache.
export const dynamic = "force-dynamic";

/**
 * Verejná stránka /music.
 *
 * Server rendrovanie funguje bez znalosti konkrétneho `voterId` (ten je len
 * v localStorage klienta) — počiatočný SSR fetch teda ide s voterId=null,
 * takže všetky pesničky sú „not liked by me". Klient hneď po hydration
 * spraví soft-refresh cez server action so svojím voterId a doplní stav
 * `likedByMe`. Rebríček (počty lajkov) je správny hneď od SSR.
 */
export default async function MusicPage() {
  // Súbežne: pesničky + rola prihláseného. Rola rozhodne, či klient
  // ukáže DJ admin tlačidlá (admin aj dj má povolené).
  const [initialSongs, role] = await Promise.all([
    getSongs(null),
    getCurrentRole(),
  ]);
  const isDj = role === "admin" || role === "dj";

  return (
    <main className="min-h-screen bg-gradient-to-b from-sky-100 via-sky-50 to-white">
      <div className="max-w-3xl mx-auto px-5 sm:px-6 py-10 sm:py-14">
        {/* Back link + nadpis */}
        <header className="mb-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white/70 backdrop-blur border border-sky-100 text-slate-600 text-sm font-medium shadow-sm hover:bg-white hover:text-sky-700 hover:border-sky-200 transition-colors"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M17 10a.75.75 0 0 1-.75.75H5.612l3.7 3.7a.75.75 0 1 1-1.06 1.06l-5-5a.75.75 0 0 1 0-1.06l5-5a.75.75 0 1 1 1.06 1.06l-3.7 3.7H16.25A.75.75 0 0 1 17 10Z"
                clipRule="evenodd"
              />
            </svg>
            <span>Späť</span>
          </Link>

          <div className="mt-6 text-center">
            <p className="uppercase tracking-[0.4em] text-sky-600 text-[11px] sm:text-xs mb-3">
              Naša svadobná párty
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl md:text-6xl text-sky-900 leading-tight">
              Playlist{" "}
              <span className="italic text-sky-500">&amp;</span> hlasovanie
            </h1>
            <p className="mt-4 text-slate-600 max-w-xl mx-auto text-sm sm:text-base leading-relaxed">
              Pridaj pesničku, ktorú chceš na svadbe počuť, a zalajkuj tie od
              ostatných. DJ hrá podľa rebríčka — čím viac ❤, tým skôr sa
              dostane na rad.
            </p>
          </div>
        </header>

        <MusicClient initialSongs={initialSongs} isDj={isDj} />

        <p className="text-center text-xs text-slate-400 mt-10">
          💡 Tip: jeden prehliadač = jeden hlas na pesničku. Klikni na ❤ znova
          na odobratie lajku.
        </p>
      </div>
    </main>
  );
}
