import Link from "next/link";

import { getSeatingMapData } from "@/app/actions/seating";
import { requireAdminPage } from "@/app/lib/auth";
import AdminNav from "@/app/components/AdminNav";
import PageBackdrop from "@/app/components/PageBackdrop";

import RoomMap from "./RoomMap";

export const metadata = {
  title: "Mapa sály · admin",
};

// Vždy čerstvé dáta — stoly sa medzitým mohli pridať / upraviť v /seating.
export const dynamic = "force-dynamic";

export default async function SeatingMapPage() {
  await requireAdminPage();
  const { tables, room } = await getSeatingMapData();

  return (
    <>
      <AdminNav />
      <main className="relative isolate min-h-screen pt-8 pb-10 px-4 sm:px-6">
        <PageBackdrop />
        <div className="max-w-7xl mx-auto">
          <header className="mb-6 flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <Link
                href="/seating"
                className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white border border-brand-100 text-slate-600 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 transition-colors"
              >
                <span aria-hidden="true">←</span>
                <span>Späť na zasadací poriadok</span>
              </Link>
            </div>

            <h1 className="font-serif text-4xl md:text-5xl text-brand-900">Mapa sály</h1>
          </header>

          {tables.length === 0 && (
            <p className="mb-4 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
              Zatiaľ tu nie sú žiadne stoly — pridaj ich v zasadacom poriadku.
              Tvar miestnosti si môžeš pripraviť už teraz.
            </p>
          )}

          <RoomMap tables={tables} initialRoom={room} />
        </div>
      </main>
    </>
  );
}
