import Link from "next/link";

import { getGuests } from "@/app/actions/guests";
import { getInvitations } from "@/app/actions/invitations";
import LogoutButton from "@/app/components/LogoutButton";
import { requireAdminPage } from "@/app/lib/auth";
import PageBackdrop from "@/app/components/PageBackdrop";

import AddGuestButton from "./AddGuestButton";
import GuestsTableClient from "./GuestsTableClient";

export const metadata = {
  title: "Guests · admin",
};

// Vždy načítaj čerstvé dáta z DB (bez cache).
export const dynamic = "force-dynamic";

export default async function GuestsPage() {
  await requireAdminPage();
  // Paralelne — nezávislé queries.
  const [guests, invitations] = await Promise.all([
    getGuests(),
    getInvitations(),
  ]);
  const childrenCount = guests.filter((g) => g.isChild).length;

  return (
    <main className="relative isolate min-h-screen py-16 px-6">
      <PageBackdrop />
      <div className="max-w-5xl mx-auto">
        <header className="mb-6 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white border border-brand-100 text-slate-600 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 transition-colors"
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
            <LogoutButton />
          </div>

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
        </header>

        {/* Toolbar: akcie */}
        <div className="mb-4 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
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

            <Link
              href="/editor"
              className="group inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-brand-200 text-brand-700 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-brand-600 hover:text-white hover:border-brand-600 hover:shadow-md transition-all"
            >
              <span aria-hidden="true">✏️</span>
              <span>Upraviť hlavnú stránku</span>
              <span
                className="text-brand-400 group-hover:text-white/80 transition-colors"
                aria-hidden="true"
              >
                →
              </span>
            </Link>

            <Link
              href="/editor/potvrdenie"
              className="group inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-brand-200 text-brand-700 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-brand-600 hover:text-white hover:border-brand-600 hover:shadow-md transition-all"
            >
              <span aria-hidden="true">📝</span>
              <span>Upraviť formulár potvrdenia</span>
              <span
                className="text-brand-400 group-hover:text-white/80 transition-colors"
                aria-hidden="true"
              >
                →
              </span>
            </Link>

            <Link
              href="/design"
              className="group inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-brand-200 text-brand-700 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-brand-600 hover:text-white hover:border-brand-600 hover:shadow-md transition-all"
            >
              <span aria-hidden="true">🎨</span>
              <span>Dizajn stránky</span>
              <span
                className="text-brand-400 group-hover:text-white/80 transition-colors"
                aria-hidden="true"
              >
                →
              </span>
            </Link>

            <Link
              href="/nastavenia"
              className="group inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-brand-200 text-brand-700 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-brand-600 hover:text-white hover:border-brand-600 hover:shadow-md transition-all"
            >
              <span aria-hidden="true">⚙️</span>
              <span>Nastavenia</span>
              <span
                className="text-brand-400 group-hover:text-white/80 transition-colors"
                aria-hidden="true"
              >
                →
              </span>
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
