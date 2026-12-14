"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

import type { InvitationWithGuests } from "@/app/actions/invitations";
import type { Guest } from "@/db/schema";

import Picker from "@/app/components/Picker";
import { DELIVERY_METHODS } from "@/app/lib/visits";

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
  const [delivery, setDelivery] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [extra, setExtra] = useState<ExtraFilter | null>(null);
  const [sort, setSort] = useState<SortKey>("added");

  const normalizedQuery = normalizeForSearch(query.trim());
  const isSearching = normalizedQuery.length > 0;

  // Deep link zo stránky /guests: `/invitations?highlight=<inviteCode>`.
  // Nájdenú kartu rozbalíme, doscrollujeme + krátko zvýrazníme.
  const searchParams = useSearchParams();
  const focusedCode = searchParams.get("highlight");

  const searched = useMemo(() => {
    if (!isSearching) return initialInvitations;
    return initialInvitations.filter((inv) =>
      [inv.inviteCode, inv.name, inv.visitNote, inv.city, inv.address, inv.phone, ...inv.guests.map((g) => g.name)].some((v) =>
        normalizeForSearch(v).includes(normalizedQuery),
      ),
    );
  }, [initialInvitations, normalizedQuery, isSearching]);

  // Počty pri filtroch rátame z výsledku hľadania, aby sedeli s tým, čo vidno.
  const deliveryCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of searched) m.set(i.delivery, (m.get(i.delivery) ?? 0) + 1);
    return m;
  }, [searched]);

  const filteredInvitations = useMemo(() => {
    const list = searched.filter(
      (inv) =>
        (delivery === null || inv.delivery === delivery) &&
        STATUS_FILTERS[status].test(inv) &&
        (extra === null || EXTRA_FILTERS[extra].test(inv)),
    );
    if (sort === "added") return list;
    const sorted = [...list];
    if (sort === "name") sorted.sort((a, b) => (a.name || a.inviteCode).localeCompare(b.name || b.inviteCode, "sk"));
    if (sort === "city") sorted.sort((a, b) => (a.city || "\uffff").localeCompare(b.city || "\uffff", "sk") || a.id - b.id);
    if (sort === "guests") sorted.sort((a, b) => b.guests.length - a.guests.length || a.id - b.id);
    return sorted;
  }, [searched, delivery, status, extra, sort]);

  const filtersActive = delivery !== null || status !== "all" || extra !== null;
  function resetFilters() {
    setDelivery(null);
    setStatus("all");
    setExtra(null);
    setQuery("");
  }

  const filteredOrphans = useMemo(() => {
    if (!isSearching) return initialOrphanGuests;
    return initialOrphanGuests.filter((g) =>
      normalizeForSearch(g.name).includes(normalizedQuery),
    );
  }, [initialOrphanGuests, normalizedQuery, isSearching]);

  // Osirelí hostia nemajú pozvánku — pri filtroch pozvánok ich neukazujeme.
  const shownOrphans = filtersActive ? [] : filteredOrphans;
  const nothingToShow =
    (isSearching || filtersActive) && filteredInvitations.length === 0 && shownOrphans.length === 0;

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
          placeholder="Hľadaj meno rodiny, hosťa, kód, mesto alebo poznámku…"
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

      {/* Filtre */}
      <div className="-mt-3 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="w-20 shrink-0 text-[11px] uppercase tracking-wider text-slate-400">Doručenie</span>
          <FilterChip active={delivery === null} onClick={() => setDelivery(null)}>
            Všetky <Count n={searched.length} />
          </FilterChip>
          {DELIVERY_METHODS.map((d) => (
            <FilterChip key={d.key || "none"} active={delivery === d.key} onClick={() => setDelivery(delivery === d.key ? null : d.key)}>
              {d.emoji} {d.label} <Count n={deliveryCounts.get(d.key) ?? 0} />
            </FilterChip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="w-20 shrink-0 text-[11px] uppercase tracking-wider text-slate-400">Stav</span>
          {(Object.keys(STATUS_FILTERS) as StatusFilter[]).map((k) => (
            <FilterChip key={k} active={status === k} onClick={() => setStatus(status === k && k !== "all" ? "all" : k)}>
              {STATUS_FILTERS[k].label}
              {k !== "all" && <Count n={searched.filter(STATUS_FILTERS[k].test).length} />}
            </FilterChip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="w-20 shrink-0 text-[11px] uppercase tracking-wider text-slate-400">Ďalšie</span>
          {(Object.keys(EXTRA_FILTERS) as ExtraFilter[]).map((k) => {
            const n = searched.filter(EXTRA_FILTERS[k].test).length;
            if (n === 0 && extra !== k) return null;
            return (
              <FilterChip key={k} active={extra === k} onClick={() => setExtra(extra === k ? null : k)}>
                {EXTRA_FILTERS[k].label} <Count n={n} />
              </FilterChip>
            );
          })}
          <div className="ml-auto">
            <Picker
              value={sort}
              onChange={(v) => v && setSort(v)}
              options={[
                { value: "added" as SortKey, label: "podľa pridania" },
                { value: "name" as SortKey, label: "podľa mena" },
                { value: "city" as SortKey, label: "podľa mesta" },
                { value: "guests" as SortKey, label: "podľa počtu hostí" },
              ]}
              ariaLabel="Zoradiť"
              renderValue={(o) => (
                <>
                  <span className="text-slate-400">Zoradiť </span>
                  {o.label}
                </>
              )}
              className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-300"
            />
          </div>
        </div>
        {(filtersActive || isSearching) && (
          <p className="text-xs text-slate-500">
            Zobrazené {filteredInvitations.length} z {initialInvitations.length} pozvánok ·{" "}
            <button type="button" onClick={resetFilters} className="text-brand-700 hover:underline">
              zrušiť filtre
            </button>
          </p>
        )}
      </div>

      {nothingToShow ? (
        <p className="text-center text-slate-500 mt-8 text-sm">
          Nič nezodpovedá zvoleným filtrom.{" "}
          <button type="button" onClick={resetFilters} className="text-brand-700 hover:underline">
            Zrušiť filtre
          </button>
        </p>
      ) : (
        <>
          {/* Zoznam pozvánok */}
          <ul className="space-y-2">
            {filteredInvitations.map((inv) => (
              <InvitationCard
                key={inv.id}
                invitation={inv}
                allInvitations={initialInvitations}
                highlight={normalizedQuery}
                focused={focusedCode === inv.inviteCode}
              />
            ))}
          </ul>

          {filteredInvitations.length === 0 && !isSearching && !filtersActive && (
            <p className="text-center text-slate-500 mt-4 text-sm">
              Zatiaľ tu nie sú žiadne pozvánky. Pridaj prvú tlačidlom hore
              vpravo.
            </p>
          )}

          {/* Orphan hostia — bez zodpovedajúcej pozvánky */}
          {shownOrphans.length > 0 && (
            <OrphanGuestsCard
              guests={shownOrphans}
              invitations={initialInvitations}
              highlight={normalizedQuery}
            />
          )}
        </>
      )}
    </div>
  );
}

type Inv = InvitationWithGuests;
type StatusFilter = "all" | "notSent" | "sent" | "waiting" | "answered";
type ExtraFilter = "note" | "noGuests" | "noAddress" | "noVisitDate";
type SortKey = "added" | "name" | "city" | "guests";

const answered = (inv: Inv) => inv.guests.length > 0 && inv.guests.every((g) => g.attendance === "yes" || g.attendance === "no");

const STATUS_FILTERS: Record<StatusFilter, { label: string; test: (inv: Inv) => boolean }> = {
  all: { label: "Všetky", test: () => true },
  notSent: { label: "📭 Nedoručené", test: (i) => !i.invitationSent },
  sent: { label: "📬 Doručené", test: (i) => i.invitationSent },
  waiting: { label: "⏳ Čakajú na odpoveď", test: (i) => i.invitationSent && !answered(i) },
  answered: { label: "✅ Všetci odpovedali", test: answered },
};

const EXTRA_FILTERS: Record<ExtraFilter, { label: string; test: (inv: Inv) => boolean }> = {
  note: { label: "📝 S poznámkou", test: (i) => i.visitNote.trim() !== "" },
  noGuests: { label: "👥 Bez hostí", test: (i) => i.guests.length === 0 },
  noAddress: { label: "📍 Osobne bez adresy", test: (i) => i.delivery === "personal" && i.lat === null },
  noVisitDate: { label: "🗓️ Osobne bez termínu", test: (i) => i.delivery === "personal" && !i.visitDate },
};

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs transition-colors ${
        active ? "bg-brand-600 border-brand-600 text-white" : "border-brand-100 bg-white/90 text-slate-700 hover:border-brand-300 hover:bg-brand-50"
      }`}
    >
      {children}
    </button>
  );
}

function Count({ n }: { n: number }) {
  return <span className="ml-0.5 tabular-nums opacity-60">{n}</span>;
}
