"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { updateGuestInvitationId } from "@/app/actions/guests";
import type { Guest } from "@/db/schema";

import GuestMiniRow from "./GuestMiniRow";

/**
 * Špeciálna „karta" pre hostí, ktorých `invitationId` nemá zhodu v tabuľke
 * `invitations` (napr. staré seedovacie „0", „-1", alebo relikt po zmazaní
 * pozvánky). Admin ich môže preklikať a presunúť na existujúcu pozvánku.
 *
 * Skupinujeme ich podľa `invitationId`, lebo v seedu môže byť viacero
 * hostí s rovnakým „prázdnym" kódom a je pohodlnejšie presunúť ich naraz.
 */
export default function OrphanGuestsCard({
  guests: orphanGuests,
  allInvitationCodes,
  highlight,
}: {
  guests: Guest[];
  allInvitationCodes: string[];
  highlight?: string;
}) {
  const router = useRouter();
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [reassignTargets, setReassignTargets] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Skupinovanie podľa invitation_id.
  const groups = new Map<string, Guest[]>();
  for (const g of orphanGuests) {
    const arr = groups.get(g.invitationId);
    if (arr) arr.push(g);
    else groups.set(g.invitationId, [g]);
  }

  function toggleGroup(code: string) {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  function handleReassign(code: string) {
    const target = reassignTargets[code];
    if (!target) return;
    const groupGuests = groups.get(code) ?? [];
    setError(null);
    startTransition(async () => {
      try {
        // Nemáme bulk update endpoint pre invitationId — pošleme N volaní.
        // Pri desiatkach hostí je to úplne v poriadku (jednorazová admin
        // operácia). V budúcnosti sa dá spraviť dedikovaný action.
        for (const g of groupGuests) {
          await updateGuestInvitationId(g.id, target);
        }
        router.refresh();
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Chyba pri presune.");
      }
    });
  }

  return (
    <section className="rounded-3xl border-2 border-dashed border-amber-300 bg-amber-50/40 overflow-hidden">
      <header className="px-5 py-4 border-b border-amber-200 bg-amber-100/60">
        <p className="text-[11px] uppercase tracking-widest text-amber-700">
          ⚠ Pozor
        </p>
        <h2 className="font-serif text-2xl text-amber-900">
          Bez pozvánky ({orphanGuests.length})
        </h2>
        <p className="text-xs text-amber-800 mt-1">
          Títo hostia majú v poli <code>invitation_id</code> kód, ktorý nie je
          v zozname pozvánok. Presuň ich na existujúcu pozvánku, alebo si
          najprv vytvor novú s daným kódom.
        </p>
        {error && (
          <p className="mt-2 text-xs text-rose-700">{error}</p>
        )}
      </header>

      <ul className="divide-y divide-amber-200/60">
        {Array.from(groups.entries()).map(([code, groupGuests]) => {
          const expanded = expandedGroups.has(code);
          return (
            <li key={code} className="bg-white">
              <div className="px-5 py-3 flex items-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => toggleGroup(code)}
                  className="inline-flex items-center gap-1.5 text-sm text-slate-700 hover:text-brand-700 font-medium"
                  aria-expanded={expanded}
                >
                  <span
                    className={`inline-block transition-transform ${expanded ? "rotate-90" : ""}`}
                    aria-hidden="true"
                  >
                    ▸
                  </span>
                  <span className="font-mono bg-slate-100 rounded px-2 py-0.5 text-xs">
                    {code === "" ? "(prázdny kód)" : code}
                  </span>
                  <span className="text-slate-500">
                    · {groupGuests.length} hostí
                  </span>
                </button>

                <div className="ml-auto flex items-center gap-2">
                  <select
                    value={reassignTargets[code] ?? ""}
                    onChange={(e) =>
                      setReassignTargets((prev) => ({
                        ...prev,
                        [code]: e.target.value,
                      }))
                    }
                    disabled={isPending}
                    className="px-2 py-1 rounded border border-brand-100 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
                  >
                    <option value="">→ presunúť na…</option>
                    {allInvitationCodes.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleReassign(code)}
                    disabled={isPending || !reassignTargets[code]}
                    className="px-3 py-1 rounded bg-brand-600 text-white text-xs font-medium hover:bg-brand-700 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isPending ? "…" : "Presunúť"}
                  </button>
                </div>
              </div>

              {expanded && (
                <ul className="divide-y divide-brand-100 border-t border-slate-100">
                  {groupGuests.map((g) => (
                    <GuestMiniRow key={g.id} guest={g} highlight={highlight} />
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
