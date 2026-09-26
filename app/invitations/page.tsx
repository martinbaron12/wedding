import Link from "next/link";

import { getInvitationsWithGuests } from "@/app/actions/invitations";

import AddInvitationButton from "./AddInvitationButton";
import InvitationsListClient from "./InvitationsListClient";

export const metadata = {
  title: "Pozvánky · admin",
};

// Vždy fresh z DB (bez cache) — rovnako ako /guests.
export const dynamic = "force-dynamic";

export default async function InvitationsPage() {
  const { invitations, orphanGuests } = await getInvitationsWithGuests();

  const totalGuests = invitations.reduce(
    (sum, inv) => sum + inv.guests.length,
    0,
  );

  return (
    <main className="min-h-screen bg-slate-50 py-16 px-6">
      <div className="max-w-5xl mx-auto">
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
            Pozvánky{" "}
            <span className="text-slate-400 text-2xl align-middle">
              · {invitations.length}
            </span>
            <span
              className="ml-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-100 border border-sky-200 text-sky-800 text-xs font-semibold uppercase tracking-wider align-middle"
              title={`Spolu ${totalGuests} hostí naprieč pozvánkami`}
            >
              <span aria-hidden="true">👥</span>
              {totalGuests} hostí
            </span>
          </h1>
        </header>

        {/* Toolbar */}
        <div className="mb-4 flex items-center justify-between gap-3 flex-wrap">
          <Link
            href="/guests"
            className="text-xs text-sky-700 hover:text-sky-900 underline underline-offset-2"
          >
            → prepnúť na zoznam hostí
          </Link>
          <AddInvitationButton />
        </div>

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
  );
}
