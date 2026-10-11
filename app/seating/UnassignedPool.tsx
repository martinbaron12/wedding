"use client";

import { useDroppable } from "@dnd-kit/core";

import type { Guest } from "@/db/schema";

import GuestChip from "./GuestChip";

/**
 * Sticky panel v hornej časti /seating stránky, ktorý drží všetkých
 * ešte nepriradených hostí. Slúži zároveň ako:
 *  - zdroj (odkiaľ ťaháš hosťa na stôl)
 *  - cieľ (kam hosťa hodíš, keď ho chceš zo stola stiahnuť)
 *
 * `id: "unassigned"` — sentinel, ktorý `SeatingBoard.handleDragEnd`
 * mapuje na `tableId = null`.
 *
 * Prečo sticky? Pri veľa stoloch (napr. 15 stolov v mriežke) sa admin
 * scrolluje dole a stále chce mať prehľad, kto ešte nemá stôl,
 * plus musí vedieť potiahnuť chip späť do poolu bez scrollovania.
 */
export default function UnassignedPool({ guests }: { guests: Guest[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: "unassigned" });

  return (
    <div
      ref={setNodeRef}
      className={`sticky top-2 z-20 rounded-3xl border-2 border-dashed p-4 backdrop-blur-md transition-colors ${
        isOver
          ? "bg-brand-100/80 border-brand-400"
          : "bg-white/85 border-brand-200"
      }`}
    >
      <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
        <h2 className="font-serif text-xl text-slate-800">
          Nezasadení{" "}
          <span className="text-slate-400 text-sm align-middle">
            · {guests.length}
          </span>
        </h2>
        {guests.length === 0 && (
          <span className="text-xs text-emerald-700 font-medium">
            ✅ Všetci hostia majú stôl
          </span>
        )}
      </div>

      {guests.length === 0 ? (
        <p className="text-xs text-slate-400 italic">
          Sem môžeš pretiahnuť hosťa, aby si ho zo stola stiahol späť do poolu.
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {guests.map((g) => (
            <GuestChip key={g.id} guest={g} />
          ))}
        </div>
      )}
    </div>
  );
}
