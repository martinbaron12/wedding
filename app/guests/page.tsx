import Link from "next/link";

import { getGuests } from "@/app/actions/guests";
import { getInvitations } from "@/app/actions/invitations";

import AddGuestButton from "./AddGuestButton";
import GuestsTableClient from "./GuestsTableClient";

export const metadata = {
  title: "Guests · admin",
};

// Vždy načítaj čerstvé dáta z DB (bez cache).
export const dynamic = "force-dynamic";

export default async function GuestsPage() {
  // Paralelne — nezávislé queries.
  const [guests, invitations] = await Promise.all([
    getGuests(),
    getInvitations(),
  ]);
  const childrenCount = guests.filter((g) => g.isChild).length;

  return (
    <main className="min-h-screen bg-slate-50 py-16 px-6">
      <div className="max-w-5xl mx-auto">
        <header className="mb-6 flex items-center justify-between gap-4 flex-wrap">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white border border-slate-200 text-slate-600 text-sm font-medium shadow-sm hover:bg-sky-50 hover:text-sky-700 hover:border-sky-200 transition-colors"
            aria-label="Späť na hlavnú stránku "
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
            <span>Späť na hlavnú</span>
          </Link>

          <h1 className="font-serif text-4xl md:text-5xl text-sky-900">
            Hostia{" "}
            <span className="text-slate-400 text-2xl align-middle">
              · {guests.length}
            </span>
            {childrenCount > 0 && (
              <span
                className="ml-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 border border-amber-200 text-amber-800 text-xs font-semibold uppercase tracking-wider align-middle"
                title={`${childrenCount} detí označených adminom`}
              >
                <span aria-hidden="true">🧒</span>
                {childrenCount} {childrenCount === 1 ? "dieťa" : childrenCount < 5 ? "deti" : "detí"}
              </span>
            )}
          </h1>
        </header>

        {/* Toolbar: akcie */}
        <div className="mb-4 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 text-xs">
            <Link
              href="/invitations"
              className="text-sky-700 hover:text-sky-900 underline underline-offset-2"
            >
              → zoznam pozvánok
            </Link>
            <span className="text-slate-300">·</span>
            <Link
              href="/seating"
              className="text-sky-700 hover:text-sky-900 underline underline-offset-2"
            >
              → zasadací poriadok
            </Link>
          </div>
          <AddGuestButton invitations={invitations} />
        </div>

        <GuestsTableClient
          initialGuests={guests}
          invitations={invitations}
        />

        {guests.length === 0 && (
          <p className="text-center text-slate-500 mt-8 text-sm">
            V databáze zatiaľ nie sú žiadni hostia.
          </p>
        )}

        <p className="text-xs text-slate-400 mt-4">
          💡 Tip: chyť ikonu <span className="font-mono">⠿</span> vľavo a
          ťahaním presuň riadok. Nové poradie sa uloží automaticky. Na mobile
          ikonu na chvíľu podrž a potom ťahaj.
        </p>
        <p className="text-xs text-slate-400 mt-1">
          🧒 Ikonou dieťaťa v stĺpci „Akcie“ označíš hosťa ako dieťa .
        </p>
      </div>
    </main>
  );
}
