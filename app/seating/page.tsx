import Link from "next/link";

import { getSeatingData } from "@/app/actions/seating";

import SeatingBoard from "./SeatingBoard";

export const metadata = {
  title: "Zasadací poriadok · admin",
};

// Vždy čerstvé dáta — admin často mení priradenia a chceme aktuálny stav.
export const dynamic = "force-dynamic";

export default async function SeatingPage() {
  const { tables, guests } = await getSeatingData();

  const seatedCount = guests.filter((g) => g.seatingTableId !== null).length;

  return (
    <main className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6">
      <div className="max-w-7xl mx-auto">
        <header className="mb-6 flex items-center justify-between gap-4 flex-wrap">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white border border-slate-200 text-slate-600 text-sm font-medium shadow-sm hover:bg-sky-50 hover:text-sky-700 hover:border-sky-200 transition-colors"
            aria-label="Späť na hlavnú stránku"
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
            Zasadací poriadok{" "}
            <span className="text-slate-400 text-2xl align-middle">
              · {seatedCount}/{guests.length}
            </span>
          </h1>
        </header>

        <div className="mb-4 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 text-xs">
            <Link
              href="/guests"
              className="text-sky-700 hover:text-sky-900 underline underline-offset-2"
            >
              → zoznam hostí
            </Link>
            <span className="text-slate-300">·</span>
            <Link
              href="/invitations"
              className="text-sky-700 hover:text-sky-900 underline underline-offset-2"
            >
              → pozvánky
            </Link>
          </div>
        </div>

        <SeatingBoard initialTables={tables} initialGuests={guests} />

        <p className="text-xs text-slate-400 mt-6">
          💡 Tip: chyť hosťa (chip s menom) a presuň ho na iný stôl alebo späť
          do poolu „Nezasadení&ldquo;. Zmena sa uloží automaticky.
        </p>
      </div>
    </main>
  );
}
