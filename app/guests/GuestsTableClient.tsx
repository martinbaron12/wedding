"use client";

import dynamic from "next/dynamic";

import type { Guest } from "@/db/schema";

/**
 * Client-side wrapper okolo `SortableGuestsTable`.
 *
 * Prečo ssr:false?
 * @dnd-kit interne používa counter na generovanie unikátnych `aria-describedby`
 * ID pre draggable prvky. Tento counter môže mať iný stav na serveri a na
 * klientovi, čo spôsobuje React hydration mismatch. Vyrenderovanie celej
 * tabuľky až na klientovi tento konflikt eliminuje.
 *
 * Loading fallback zabezpečí, že sa počas hydrácie zobrazí kostra tabuľky
 * s rovnakou štruktúrou (aby nedošlo k layout shiftu).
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
}: {
  initialGuests: Guest[];
}) {
  return <SortableGuestsTable initialGuests={initialGuests} />;
}
