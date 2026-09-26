"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";

import type { Guest, Invitation } from "@/db/schema";

import GuestsFilterBar, {
  isFilterActive,
  makeEmptyFilter,
  normalizeForSearch,
  type GuestsFilterState,
} from "./GuestsFilterBar";

/**
 * Client-side wrapper okolo `SortableGuestsTable` + panel filtrov.
 *
 * Prečo ssr:false pre samotnú tabuľku?
 * @dnd-kit interne používa counter na generovanie unikátnych `aria-describedby`
 * ID pre draggable prvky. Tento counter môže mať iný stav na serveri a na
 * klientovi, čo spôsobuje React hydration mismatch. Vyrenderovanie celej
 * tabuľky až na klientovi tento konflikt eliminuje.
 *
 * Filter bar rendrujeme okamžite (bez dynamic importu) — nič v ňom
 * nespôsobuje hydration mismatch.
 */
const SortableGuestsTable = dynamic(() => import("./SortableGuestsTable"), {
  ssr: false,
  loading: () => (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full text-sm">
        <tbody>
          <tr>
            <td className="px-4 py-12 text-center text-slate-400 text-sm">
              Načítavam hostí…
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  ),
});

export default function GuestsTableClient({
  initialGuests,
  invitations,
}: {
  initialGuests: Guest[];
  invitations: Invitation[];
}) {
  const [filter, setFilter] = useState<GuestsFilterState>(makeEmptyFilter());

  const active = isFilterActive(filter);

  // Aplikuj filter: kategórie sú „whitelist" (ak nie je vybraná žiadna,
  // ani „bez kategórie", zobraz všetkých). Ostatné filtre (deti, ID query,
  // pozvánka doručená, RSVP odoslané) sú AND ďalej zužujúce podmienky.
  const filteredGuests = useMemo(() => {
    if (!active) return initialGuests;

    const catFilterActive =
      filter.categories.size > 0 || filter.uncategorized;
    const idQuery = filter.invitationIdQuery.trim().toLowerCase();
    // Pre meno normalizujeme mimo slučky, aby sa neopakovalo N-krát.
    // Diakritiky-insenzitívne: „zuz" nájde aj „Zuzana", aj „Žuža".
    const nameQuery = normalizeForSearch(filter.nameQuery.trim());

    return initialGuests.filter((g) => {
      // Kategórie (whitelist)
      if (catFilterActive) {
        if (g.category === null) {
          if (!filter.uncategorized) return false;
        } else if (!filter.categories.has(g.category)) {
          return false;
        }
      }
      // Iba deti
      if (filter.onlyChildren && !g.isChild) return false;
      // Meno – substring, diakritiky-insenzitívne
      if (nameQuery && !normalizeForSearch(g.name).includes(nameQuery)) {
        return false;
      }
      // ID pozvánky – presná zhoda (case-insensitive). Zámerne NIE substring
      // ani startsWith, inak by „2" vrátilo aj „20", „21" atď.
      if (idQuery && g.invitationId.toLowerCase() !== idQuery) {
        return false;
      }
      if (filter.invitationSent === "yes" && !g.invitationSent) return false;
      if (filter.invitationSent === "no" && g.invitationSent) return false;
      // RSVP odoslané hosťom
      if (filter.submitted === "yes" && !g.submitted) return false;
      if (filter.submitted === "no" && g.submitted) return false;
      return true;
    });
  }, [initialGuests, filter, active]);

  return (
    <>
      <div className="mb-4">
        <GuestsFilterBar
          filter={filter}
          onChange={setFilter}
          totalCount={initialGuests.length}
          visibleCount={filteredGuests.length}
          invitations={invitations}
        />
      </div>

      <SortableGuestsTable
        initialGuests={filteredGuests}
        invitations={invitations}
        dragDisabled={active}
      />

      {active && filteredGuests.length === 0 && (
        <p className="text-center text-slate-500 mt-6 text-sm">
          Žiadni hostia nespĺňajú zvolený filter.
        </p>
      )}
    </>
  );
}
