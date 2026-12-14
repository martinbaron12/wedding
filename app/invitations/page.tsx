import Link from "next/link";

import { getInvitationsWithGuests } from "@/app/actions/invitations";
import { requireAdminPage } from "@/app/lib/auth";
import { getGuestCategories } from "@/app/lib/guest-categories-server";
import { getRsvpForm } from "@/app/lib/rsvp-form-server";
import { RsvpFieldsProvider } from "@/app/guests/RsvpFieldsContext";
import { CategoriesProvider } from "@/app/guests/CategoriesContext";
import AdminNav from "@/app/components/AdminNav";
import PageBackdrop from "@/app/components/PageBackdrop";

import AddInvitationButton from "./AddInvitationButton";
import InvitationsListClient from "./InvitationsListClient";

export const metadata = {
  title: "Pozvánky · admin",
};

// Vždy fresh z DB (bez cache) — rovnako ako /guests.
export const dynamic = "force-dynamic";

export default async function InvitationsPage() {
  const weddingId = await requireAdminPage();
  const [{ invitations, orphanGuests }, categories, rsvpForm] = await Promise.all([
    getInvitationsWithGuests(),
    getGuestCategories(weddingId),
    getRsvpForm(weddingId),
  ]);

  const totalGuests = invitations.reduce(
    (sum, inv) => sum + inv.guests.length,
    0,
  );

  // Pre výber hostí pri tvorbe pozvánky — kto je kde.
  const guestOptions = [
    ...orphanGuests.map((g) => ({ id: g.id, name: g.name, invitation: "" })),
    ...invitations.flatMap((inv) =>
      inv.guests.map((g) => ({ id: g.id, name: g.name, invitation: inv.name || inv.inviteCode })),
    ),
  ];

  return (
    <CategoriesProvider categories={categories}>
      <RsvpFieldsProvider fields={rsvpForm.fields}>
      <AdminNav />
      <main className="relative isolate min-h-screen pt-8 pb-16 px-6">
        <PageBackdrop />
        <div className="max-w-5xl mx-auto">
          <header className="mb-6 flex items-center justify-between gap-4 flex-wrap">
            <h1 className="font-serif text-4xl md:text-5xl text-brand-900">
              Pozvánky{" "}
              <span className="text-slate-400 text-2xl align-middle">
                · {invitations.length}
              </span>
              <span
                className="ml-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-100 border border-brand-200 text-brand-800 text-xs font-semibold uppercase tracking-wider align-middle"
                title={`Spolu ${totalGuests} hostí naprieč pozvánkami`}
              >
                <span aria-hidden="true">👥</span>
                {totalGuests} hostí
              </span>
            </h1>
            <div className="flex items-center gap-2">
              <Link
                href="/invitations/navstevy"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-brand-200 bg-white/80 text-brand-800 text-sm font-medium shadow-sm hover:bg-white transition-colors"
              >
                <span aria-hidden="true">🗺️</span> Trasa návštev
              </Link>
              <AddInvitationButton guests={guestOptions} />
            </div>
          </header>

          <InvitationsListClient
            initialInvitations={invitations}
            initialOrphanGuests={orphanGuests}
          />

          <p className="text-xs text-slate-400 mt-6">
            💡 Klikni na kód alebo meno pozvánky pre inline úpravu. Pozvánku
            nedá zmazať pokiaľ má pripojených hostí — najskôr ich musíš
            presunúť inam.
          </p>
        </div>
      </main>
      </RsvpFieldsProvider>
    </CategoriesProvider>
  );
}
