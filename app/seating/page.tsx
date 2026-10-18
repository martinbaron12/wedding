import Link from "next/link";

import { getSeatingData } from "@/app/actions/seating";
import LogoutButton from "@/app/components/LogoutButton";
import { requireAdminPage } from "@/app/lib/auth";
import PageBackdrop from "@/app/components/PageBackdrop";

import { coupleToGuest } from "./couple";
import SeatingBoard from "./SeatingBoard";

export const metadata = {
  title: "Zasadací poriadok · admin",
};

// Vždy čerstvé dáta — admin často mení priradenia a chceme aktuálny stav.
export const dynamic = "force-dynamic";

export default async function SeatingPage() {
  await requireAdminPage();
  const { tables, guests, couple } = await getSeatingData();
  // Ženích a nevesta sa v boarde správajú ako hostia, ale do počtov
  // hostí v nadpise sa nerátajú (viď app/seating/couple.ts).
  const boardGuests = [...couple.map(coupleToGuest), ...guests];

  const seatedCount = guests.filter((g) => g.seatingTableId !== null).length;

  return (
    <main className="relative isolate min-h-screen py-10 px-4 sm:px-6">
      <PageBackdrop />
      <div className="max-w-7xl mx-auto">
        <header className="mb-6 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white border border-brand-100 text-slate-600 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 transition-colors"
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
            <LogoutButton />
          </div>

          <h1 className="font-serif text-4xl md:text-5xl text-brand-900">
            Zasadací poriadok{" "}
            <span className="text-slate-400 text-2xl align-middle">
              · {seatedCount}/{guests.length}
            </span>
          </h1>
        </header>

        <div className="mb-4 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/guests"
              className="group inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-brand-200 text-brand-700 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-brand-600 hover:text-white hover:border-brand-600 hover:shadow-md transition-all"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-4 h-4"
                aria-hidden="true"
              >
                <path d="M7 8a3 3 0 1 1 6 0 3 3 0 0 1-6 0ZM14.5 9a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5ZM1.615 16.428a1.224 1.224 0 0 1-.569-1.175 6.002 6.002 0 0 1 11.908 0c.058.467-.172.92-.57 1.174A9.953 9.953 0 0 1 7 18a9.953 9.953 0 0 1-5.385-1.572ZM14.5 16h-.106c.07-.297.088-.611.048-.933a7.47 7.47 0 0 0-1.588-3.755 4.502 4.502 0 0 1 5.874 2.636.818.818 0 0 1-.36.98A7.465 7.465 0 0 1 14.5 16Z" />
                <path d="M5.5 9a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Z" />
              </svg>
              <span>Zoznam hostí</span>
              <span
                className="text-brand-400 group-hover:text-white/80 transition-colors"
                aria-hidden="true"
              >
                →
              </span>
            </Link>

            <Link
              href="/seating/mapa"
              className="group inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-brand-200 text-brand-700 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-brand-500 hover:text-white hover:border-brand-500 hover:shadow-md transition-all"
            >
              <span aria-hidden="true">🗺️</span>
              <span>Mapa sály</span>
              <span
                className="text-brand-400 group-hover:text-white/80 transition-colors"
                aria-hidden="true"
              >
                →
              </span>
            </Link>

            <Link
              href="/invitations"
              className="group inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-brand-200 text-brand-700 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-brand-600 hover:text-white hover:border-brand-600 hover:shadow-md transition-all"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-4 h-4"
                aria-hidden="true"
              >
                <path d="M3 4.75A2.75 2.75 0 0 1 5.75 2h8.5A2.75 2.75 0 0 1 17 4.75v10.5A2.75 2.75 0 0 1 14.25 18h-8.5A2.75 2.75 0 0 1 3 15.25V4.75Zm3.25.75a.75.75 0 0 0 0 1.5h7.5a.75.75 0 0 0 0-1.5h-7.5Zm0 3.5a.75.75 0 0 0 0 1.5h7.5a.75.75 0 0 0 0-1.5h-7.5Zm0 3.5a.75.75 0 0 0 0 1.5h4.5a.75.75 0 0 0 0-1.5h-4.5Z" />
              </svg>
              <span>Zoznam pozvánok</span>
              <span
                className="text-brand-400 group-hover:text-white/80 transition-colors"
                aria-hidden="true"
              >
                →
              </span>
            </Link>
          </div>
        </div>

      </div>

      {/* Mimo max-w-7xl — sekcia so stolmi sa roztiahne na celú šírku
          obrazovky; obmedzené časti si SeatingBoard centruje sám. */}
      <SeatingBoard initialTables={tables} initialGuests={boardGuests} />

      <div className="max-w-7xl mx-auto">
        <p className="text-xs text-slate-400 mt-6">
          💡 Tip: chyť hosťa (chip s menom) a presuň ho na iný stôl alebo späť
          do poolu „Nezasadení&ldquo;. Zmena sa uloží automaticky.
        </p>
      </div>
    </main>
  );
}
