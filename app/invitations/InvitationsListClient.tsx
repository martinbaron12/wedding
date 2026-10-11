"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

import type { InvitationWithGuests } from "@/app/actions/invitations";
import type { Guest } from "@/db/schema";

import InvitationCard from "./InvitationCard";
import OrphanGuestsCard from "./OrphanGuestsCard";
import { normalizeForSearch } from "@/app/guests/GuestsFilterBar";

/**
 * Client wrapper okolo zoznamu pozvánok. Drží:
 *  - filter (search box) — filtruje pozvánky podľa `inviteCode`, `name`
 *    a MEN HOSTÍ vnútri (diakritiky-insenzitívne, substring).
 *
 * Ak search matchne meno hosťa, celá karta danej pozvánky zostane
 * viditeľná — dôvod: user zvyčajne hľadá „kde je Peťka?" a chce vidieť
 * kompletný kontext (kto s ňou je na tej istej pozvánke).
 */
export default function InvitationsListClient({
  initialInvitations,
  initialOrphanGuests,
}: {
  initialInvitations: InvitationWithGuests[];
  initialOrphanGuests: Guest[];
}) {
  const [query, setQuery] = useState("");

  const normalizedQuery = normalizeForSearch(query.trim());
  const isSearching = normalizedQuery.length > 0;

  // Deep link zo stránky /guests: `/invitations?highlight=<inviteCode>`.
  // Nájdenú kartu rozbalíme, doscrollujeme + krátko zvýrazníme.
  const searchParams = useSearchParams();
  const focusedCode = searchParams.get("highlight");

  const filteredInvitations = useMemo(() => {
    if (!isSearching) return initialInvitations;
    return initialInvitations.filter((inv) => {
      if (normalizeForSearch(inv.inviteCode).includes(normalizedQuery)) {
        return true;
      }
      if (normalizeForSearch(inv.name).includes(normalizedQuery)) {
        return true;
      }
      return inv.guests.some((g) =>
        normalizeForSearch(g.name).includes(normalizedQuery),
      );
    });
  }, [initialInvitations, normalizedQuery, isSearching]);

  const filteredOrphans = useMemo(() => {
    if (!isSearching) return initialOrphanGuests;
    return initialOrphanGuests.filter((g) =>
      normalizeForSearch(g.name).includes(normalizedQuery),
    );
  }, [initialOrphanGuests, normalizedQuery, isSearching]);

  const nothingToShow =
    isSearching && filteredInvitations.length === 0 && filteredOrphans.length === 0;

  return (
    <div className="space-y-6">
      {/* Search bar */}
      <div className="rounded-xl border border-brand-100 bg-white shadow-sm shadow-brand-500/10 p-3 flex items-center gap-3">
        <span className="text-slate-400" aria-hidden="true">
          🔍
        </span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Hľadaj podľa kódu, mena rodiny alebo mena hosťa…"
          className="flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
        />
        {isSearching && (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="text-xs text-slate-500 hover:text-slate-800 px-2 py-1 rounded hover:bg-slate-100"
          >
            Zrušiť
          </button>
        )}
      </div>

      {nothingToShow ? (
        <p className="text-center text-slate-500 mt-8 text-sm">
          Nič nezodpovedá vyhľadávaniu &bdquo;{query}&ldquo;.
        </p>
      ) : (
        <>
          {/* Zoznam pozvánok */}
          <ul className="space-y-3">
            {filteredInvitations.map((inv) => (
              <InvitationCard
                key={inv.id}
                invitation={inv}
                allInvitationCodes={initialInvitations
                  .filter((i) => i.id !== inv.id)
                  .map((i) => i.inviteCode)}
                highlight={normalizedQuery}
                focused={focusedCode === inv.inviteCode}
              />
            ))}
          </ul>

          {filteredInvitations.length === 0 && !isSearching && (
            <p className="text-center text-slate-500 mt-4 text-sm">
              Zatiaľ tu nie sú žiadne pozvánky. Pridaj prvú tlačidlom hore
              vpravo.
            </p>
          )}

          {/* Orphan hostia — bez zodpovedajúcej pozvánky */}
          {filteredOrphans.length > 0 && (
            <OrphanGuestsCard
              guests={filteredOrphans}
              allInvitationCodes={initialInvitations.map((i) => i.inviteCode)}
              highlight={normalizedQuery}
            />
          )}
        </>
      )}
    </div>
  );
}
