"use client";

import type { Guest, SeatingTable } from "@/db/schema";

import GuestChip from "./GuestChip";
import SeatSlot from "./SeatSlot";
import {
  getIdealLayoutSize,
  getLayoutPadding,
  getSeatPositions,
  getTableBounds,
} from "./seatGeometry";

/**
 * Vizuálna reprezentácia konkrétneho stola podľa jeho tvaru.
 *
 *  - circle   → kruhový „stôl" v strede, miesta rozmiestnené dookola.
 *  - rectangle → obdĺžnikový stôl, miesta na všetkých stranách
 *                (dlhé × krátke).
 *
 * Hostia sa indexujú podľa `seatingOrderIndex` (0-based) — toto pole
 * pôvodne slúžilo na drag reorder v rámci kontajneru, teraz je to
 * priamo pozícia miesta pri stole. Keď hosť má index mimo kapacity
 * alebo kolíduje s iným hosťom na tom istom indexe, zobrazí sa dole v
 * „mimo sedenia" sekcii (admin ho vie potiahnuť na voľné miesto).
 */
export default function TableLayout({
  table,
  guests,
}: {
  table: SeatingTable;
  guests: Guest[];
}) {
  const seats = getSeatPositions(table);
  const bounds = getTableBounds(table);

  // Mapujeme hostí na miesta podľa seatIndex. Prvý víťazí; prebytok
  // (duplicity alebo index >= capacity) ide do overflow.
  const seated = new Map<number, Guest>();
  const overflow: Guest[] = [];
  for (const g of guests) {
    const idx = g.seatingOrderIndex;
    if (idx >= 0 && idx < table.capacity && !seated.has(idx)) {
      seated.set(idx, g);
    } else {
      overflow.push(g);
    }
  }

  const isRect = table.shape === "rectangle";
  // Dynamická veľkosť podľa počtu miest — väčší stôl má väčšiu plochu
  // na vizualizáciu, menší je kompaktný. Hodnoty v px z `getIdealLayoutSize`
  // sa aplikujú inline cez style (Tailwind JIT by sa s dynamickými
  // hodnotami nebavil).
  //
  // `max-w-full` zabezpečí, že na úzkych obrazovkách (mobil) karta
  // nikdy nevyjde von z gridu — jednoducho sa zmenší proporcionálne.
  const ideal = getIdealLayoutSize(table);
  const pad = getLayoutPadding(table);

  return (
    <div
      className="mx-auto"
      style={{
        width: `${ideal.width + 2 * pad.x}px`,
        maxWidth: "100%",
        padding: `${pad.y}px ${pad.x}px`,
      }}
    >
      <div
        className="relative w-full overflow-visible"
        style={{ aspectRatio: `${ideal.width} / ${ideal.height}` }}
        role="group"
        aria-label={`Vizualizácia stola ${table.name}`}
      >
        {/* Tvar stola — meno slúži ako jeho „plakáta" (čisto vizuálny
            anchor; rename sa robí z hlavičky karty alebo z edit modalu). */}
        {isRect ? (
          <div
            className="absolute bg-gradient-to-br from-amber-50 to-amber-100 border-2 border-amber-300 rounded-lg shadow-sm shadow-brand-500/10 flex items-center justify-center"
            style={{
              left: `${(bounds.left ?? 0.3) * 100}%`,
              right: `${(1 - (bounds.right ?? 0.7)) * 100}%`,
              top: `${(bounds.top ?? 0.4) * 100}%`,
              bottom: `${(1 - (bounds.bottom ?? 0.6)) * 100}%`,
            }}
          >
            <span className="font-serif text-sm sm:text-base text-amber-800 px-2 text-center truncate leading-tight">
              {table.name}
            </span>
          </div>
        ) : (
          <div
            className="absolute bg-gradient-to-br from-amber-50 to-amber-100 border-2 border-amber-300 rounded-full shadow-sm shadow-brand-500/10 flex items-center justify-center"
            style={{
              left: `${((bounds.cx ?? 0.5) - (bounds.r ?? 0.2)) * 100}%`,
              top: `${((bounds.cy ?? 0.5) - (bounds.r ?? 0.2)) * 100}%`,
              width: `${(bounds.r ?? 0.2) * 2 * 100}%`,
              height: `${(bounds.r ?? 0.2) * 2 * 100}%`,
            }}
          >
            <span className="font-serif text-sm sm:text-base text-amber-800 px-2 text-center leading-tight break-words">
              {table.name}
            </span>
          </div>
        )}

        {/* Miesta */}
        {seats.map((s) => (
          <SeatSlot
            key={s.index}
            tableId={table.id}
            index={s.index}
            xPct={s.x * 100}
            yPct={s.y * 100}
            guest={seated.get(s.index) ?? null}
            wrap={!isRect}
          />
        ))}
      </div>

      {overflow.length > 0 && (
        <div
          className="mt-2 rounded-lg bg-amber-50 border border-amber-200 p-2"
          role="group"
          aria-label="Hostia bez konkrétneho miesta"
        >
          <p className="text-[11px] text-amber-800 font-medium mb-1 flex items-center gap-1">
            <span aria-hidden="true">⚠️</span>
            Mimo sedenia — pretiahni na voľné miesto:
          </p>
          <div className="flex flex-wrap gap-1">
            {overflow.map((g) => (
              <GuestChip key={g.id} guest={g} compact />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
