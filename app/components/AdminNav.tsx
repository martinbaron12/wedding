import Link from "next/link";

import { getCurrentRole } from "@/app/lib/auth";
import { formatPrice, isPaid } from "@/app/lib/billing";
import { platformOrigin, requireWedding } from "@/app/lib/wedding";

import AdminTabs, { type AdminTab } from "./AdminTabs";
import LogoutButton from "./LogoutButton";

const ADMIN_TABS: AdminTab[] = [
  { href: "/guests", label: "Hostia" },
  { href: "/invitations", label: "Pozvánky" },
  { href: "/seating", label: "Zasadací poriadok" },
  { href: "/checklist", label: "Checklist" },
  { href: "/rozpocet", label: "Rozpočet" },
  { href: "/editor", label: "Hlavná stránka" },
  { href: "/editor/potvrdenie", label: "Formulár potvrdenia" },
  { href: "/design", label: "Dizajn" },
  { href: "/music", label: "Hudba" },
  { href: "/fotky", label: "Fotky" },
  { href: "/nastavenia", label: "Nastavenia" },
];

/** DJ vidí iba playlist. */
const DJ_TABS: AdminTab[] = [{ href: "/music", label: "Hudba" }];

/**
 * Horná lišta administrácie — rovnaká na každej admin stránke: názov
 * svadby, odkaz na verejnú stránku, odhlásenie a záložky všetkých sekcií.
 * Neprihlásenému (napr. hosť na /music) nezobrazí nič.
 */
export default async function AdminNav() {
  const role = await getCurrentRole();
  if (!role) return null;
  const wedding = await requireWedding();
  const unpaid = role === "admin" && !isPaid(wedding);
  const hidden = role === "admin" && !unpaid && wedding.hidden;

  return (
    // Nie sticky — editory a zasadací poriadok majú vlastné lepiace lišty
    // (Uložiť, nezasadení hostia), tie by sa pod ňu schovali.
    <div className="relative z-40 bg-white/75 backdrop-blur-md border-b border-white/80 shadow-sm shadow-brand-500/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3 pb-2 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate">
            <Link
              href="/"
              title="Hlavná stránka svadby"
              className="font-serif text-xl text-brand-900 hover:text-brand-600 transition-colors"
            >
              {wedding.name}
            </Link>
            <span className="ml-2 text-[11px] uppercase tracking-wider text-slate-400">
              {role === "dj" ? "DJ" : "administrácia"}
            </span>
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-medium text-brand-700 hover:bg-brand-50 transition-colors"
            >
              Zobraziť stránku <span aria-hidden="true">↗</span>
            </Link>
            <LogoutButton />
          </div>
        </div>
        <AdminTabs tabs={role === "dj" ? DJ_TABS : ADMIN_TABS} />
      </div>
      {hidden && (
        <div className="bg-slate-100 border-t border-slate-200 text-slate-700 text-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-3 flex-wrap">
            <span>Stránka je skrytá pre verejnosť — hostia vidia „Stránka sa pripravuje“.</span>
            <Link
              href="/nastavenia"
              className="px-3 py-1 rounded-full bg-white border border-slate-300 font-medium hover:bg-slate-50 transition-colors"
            >
              Zmeniť v nastaveniach
            </Link>
          </div>
        </div>
      )}
      {unpaid && (
        <div className="bg-amber-50 border-t border-amber-200 text-amber-900 text-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-3 flex-wrap">
            <span>Stránka ešte nie je zverejnená — hostia zatiaľ vidia „Stránka sa pripravuje“.</span>
            <a
              href={`${await platformOrigin()}/moje-svadby`}
              className="px-3 py-1 rounded-full bg-amber-500 text-white font-medium hover:bg-amber-600 transition-colors"
            >
              Zverejniť za {formatPrice()}
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
