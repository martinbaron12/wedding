import { getGuests } from "@/app/actions/guests";
import { getInvitations } from "@/app/actions/invitations";
import { requireAdminPage } from "@/app/lib/auth";
import { getGuestCategories } from "@/app/lib/guest-categories-server";
import { getRsvpForm } from "@/app/lib/rsvp-form-server";
import { RsvpFieldsProvider } from "@/app/guests/RsvpFieldsContext";
import { CategoriesProvider } from "@/app/guests/CategoriesContext";
import AdminNav from "@/app/components/AdminNav";
import PageBackdrop from "@/app/components/PageBackdrop";

import AddGuestButton from "./AddGuestButton";
import CategoriesButton from "./CategoriesButton";
import GuestsTableClient from "./GuestsTableClient";

export const metadata = {
  title: "Guests · admin",
};

// Vždy načítaj čerstvé dáta z DB (bez cache).
export const dynamic = "force-dynamic";

export default async function GuestsPage() {
  const weddingId = await requireAdminPage();
  // Paralelne — nezávislé queries.
  const [guests, invitations, categories, rsvpForm] = await Promise.all([
    getGuests(),
    getInvitations(),
    getGuestCategories(weddingId),
    getRsvpForm(weddingId),
  ]);
  const categoryCounts: Record<number, number> = {};
  for (const g of guests) {
    // Hosť vo viacerých kategóriách sa ráta v každej z nich.
    for (const id of new Set(g.categoryIds)) categoryCounts[id] = (categoryCounts[id] ?? 0) + 1;
  }
  const childrenCount = guests.filter((g) => g.isChild).length;

  return (
    <CategoriesProvider categories={categories}>
      <RsvpFieldsProvider fields={rsvpForm.fields}>
      <AdminNav />
      <main className="relative isolate min-h-screen pt-8 pb-16 px-6">
        <PageBackdrop />
        <div className="max-w-7xl mx-auto">
          <header className="mb-6 flex items-center justify-between gap-4 flex-wrap">
            <h1 className="font-serif text-4xl md:text-5xl text-brand-900">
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
            <div className="flex items-center gap-2 flex-wrap">
              <CategoriesButton counts={categoryCounts} />
              <AddGuestButton invitations={invitations} />
            </div>
          </header>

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
      </RsvpFieldsProvider>
    </CategoriesProvider>
  );
}
