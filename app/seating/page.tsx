import Link from "next/link";

import { getSeatingData } from "@/app/actions/seating";
import { requireAdminPage } from "@/app/lib/auth";
import { getGuestCategories } from "@/app/lib/guest-categories-server";
import { CategoriesProvider } from "@/app/guests/CategoriesContext";
import AdminNav from "@/app/components/AdminNav";
import PageBackdrop from "@/app/components/PageBackdrop";

import { coupleToGuest } from "./couple";
import SeatingBoard from "./SeatingBoard";

export const metadata = {
  title: "Zasadací poriadok · admin",
};

// Vždy čerstvé dáta — admin často mení priradenia a chceme aktuálny stav.
export const dynamic = "force-dynamic";

export default async function SeatingPage() {
  const weddingId = await requireAdminPage();
  const [{ tables, guests, couple }, categories] = await Promise.all([
    getSeatingData(),
    getGuestCategories(weddingId),
  ]);
  // Ženích a nevesta sa v boarde správajú ako hostia, ale do počtov
  // hostí v nadpise sa nerátajú (viď app/seating/couple.ts).
  const boardGuests = [...couple.map(coupleToGuest), ...guests];

  const seatedCount = guests.filter((g) => g.seatingTableId !== null).length;

  return (
    <CategoriesProvider categories={categories}>
      <AdminNav />
      <main className="relative isolate min-h-screen pt-8 pb-10 px-4 sm:px-6">
        <PageBackdrop />
        <div className="max-w-7xl mx-auto">
          <header className="mb-6 flex items-center justify-between gap-4 flex-wrap">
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
    </CategoriesProvider>
  );
}
