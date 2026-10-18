import Link from "next/link";

import { getInvitationsWithGuests } from "@/app/actions/invitations";
import LogoutButton from "@/app/components/LogoutButton";
import { requireAdminPage } from "@/app/lib/auth";
import PageBackdrop from "@/app/components/PageBackdrop";

import AddInvitationButton from "./AddInvitationButton";
import InvitationsListClient from "./InvitationsListClient";

export const metadata = {
  title: "Pozvánky · admin",
};

// Vždy fresh z DB (bez cache) — rovnako ako /guests.
export const dynamic = "force-dynamic";

export default async function InvitationsPage() {
  await requireAdminPage();
  const { invitations, orphanGuests } = await getInvitationsWithGuests();

  const totalGuests = invitations.reduce(
    (sum, inv) => sum + inv.guests.length,
    0,
  );

  return (
    <main className="relative isolate min-h-screen py-16 px-6">
      <PageBackdrop />
      <div className="max-w-5xl mx-auto">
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
        </header>

        {/* Toolbar */}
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
              href="/seating"
              className="group inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-brand-200 text-brand-700 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-brand-600 hover:text-white hover:border-brand-600 hover:shadow-md transition-all"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-4 h-4"
                aria-hidden="true"
              >
                <path d="M10 2a1 1 0 0 1 1 1v1h3.5A2.5 2.5 0 0 1 17 6.5V11a1 1 0 1 1-2 0V6.5a.5.5 0 0 0-.5-.5h-9a.5.5 0 0 0-.5.5V11a1 1 0 1 1-2 0V6.5A2.5 2.5 0 0 1 5.5 4H9V3a1 1 0 0 1 1-1ZM3 13a1 1 0 0 1 1 1v1h12v-1a1 1 0 1 1 2 0v3a1 1 0 1 1-2 0v-.5H4v.5a1 1 0 1 1-2 0v-3a1 1 0 0 1 1-1Z" />
              </svg>
              <span>Zasadací poriadok</span>
              <span
                className="text-brand-400 group-hover:text-white/80 transition-colors"
                aria-hidden="true"
              >
                →
              </span>
            </Link>
          </div>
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
