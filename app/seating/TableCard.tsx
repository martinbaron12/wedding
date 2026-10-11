"use client";

import { useState } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";

import type { Guest, SeatingTable } from "@/db/schema";

import { getIdealLayoutSize, getLayoutPadding } from "./seatGeometry";
import TableLayout from "./TableLayout";

/**
 * Vizuálna reprezentácia jedného svadobného stola v mriežke.
 *
 * Interakcie:
 *  - drop-zone (`useDroppable` s id `table-<id>`) — sem sa hádžu chipy
 *  - inline rename mena stola (click na názov → input)
 *  - ✏️ edit tlačidlo (otvorí TableFormModal — tam sa dá zmeniť tvar,
 *    kapacita, rozmery strán)
 *  - 🗑️ delete (vpravo hore) — hostí uvoľní späť do poolu
 *  - ⠿ úchyt (`useDraggable` s id `tabledrag-<id>`) — ťahanie stola na
 *    iný stôl ich vymení v poradí (rieši SeatingBoard)
 *
 * Shape sa zobrazuje ikonkou vľavo od názvu + v tooltipe nad počítadlom.
 * Pri `rectangle` vidieť v tooltipe aj rozpis strán (napr. 2×4 + 2×2).
 */
export default function TableCard({
  table,
  guests,
  onRename,
  onEdit,
  onDelete,
}: {
  table: SeatingTable;
  guests: Guest[];
  onRename: (name: string) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `table-${table.id}` });
  // Drag celého stola iba cez úchyt — zvyšok karty ostáva voľný pre
  // ťahanie hostí. Karta sa sama nehýbe, pohyb ukazuje DragOverlay.
  const {
    setNodeRef: setHandleRef,
    attributes: handleAttributes,
    listeners: handleListeners,
    isDragging,
  } = useDraggable({ id: `tabledrag-${table.id}` });
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(table.name);

  const seated = guests.length;
  const over = seated > table.capacity;
  const almost = !over && seated === table.capacity;

  const isRect = table.shape === "rectangle";
  const shapeLabel = isRect
    ? `Obdĺžnik · ${table.seatsLong ?? "?"} × ${table.seatsShort ?? "?"} (2·${table.seatsLong ?? "?"} + 2·${table.seatsShort ?? "?"} = ${table.capacity})`
    : `Kruh · ${table.capacity} miest dookola`;

  function commitName() {
    const trimmed = nameDraft.trim();
    setEditingName(false);
    if (!trimmed || trimmed === table.name) {
      setNameDraft(table.name);
      return;
    }
    onRename(trimmed);
  }

  // Karta sa roztiahne na šírku vizualizácie + padding (p-4 = 32 px
  // horizontal). Flex-wrap parent to pekne zarovná vedľa seba. Na
  // užších obrazovkách `max-w-full` zrotuje kartu do plnej šírky.
  const ideal = getIdealLayoutSize(table);
  const pad = getLayoutPadding(table);

  return (
    <div
      ref={setNodeRef}
      style={{ width: `${ideal.width + 2 * pad.x + 32}px`, maxWidth: "100%" }}
      className={`relative rounded-3xl bg-white border-2 p-4 shadow-sm shadow-brand-500/10 transition-all ${
        isDragging ? "opacity-40 " : ""
      }${
        isOver
          ? "border-brand-500 bg-brand-50/70 shadow-md ring-2 ring-brand-200"
          : over
            ? "border-rose-300"
            : "border-brand-100"
      }`}
    >
      {/* Header: shape ikona + názov + kapacita + edit/delete */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="min-w-0 flex-1 flex items-start gap-2.5">
          <div
            className="shrink-0 mt-0.5 w-9 h-9 grid place-items-center rounded-lg bg-brand-50 border border-brand-100 text-brand-700"
            title={shapeLabel}
            aria-label={shapeLabel}
          >
            <ShapeIcon shape={table.shape} />
          </div>

          <div className="min-w-0 flex-1">
            {editingName ? (
              <input
                autoFocus
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onBlur={commitName}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitName();
                  if (e.key === "Escape") {
                    setNameDraft(table.name);
                    setEditingName(false);
                  }
                }}
                className="w-full font-serif text-lg text-brand-900 bg-white border border-brand-300 rounded px-2 py-0.5 outline-none focus:ring-2 focus:ring-brand-200"
                maxLength={100}
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setNameDraft(table.name);
                  setEditingName(true);
                }}
                className="group/name font-serif text-lg text-brand-900 hover:text-brand-700 text-left w-full flex items-center gap-1.5 min-w-0"
                title="Klikni pre premenovanie stola"
              >
                <span className="truncate">{table.name}</span>
                {/* Ikona ceruzky — vždy jemne viditeľná, pri hoveri výraznejšia.
                    Signalizuje, že meno je klikateľné (admin to na prvý pohľad
                    nevidel). */}
                <svg
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="shrink-0 w-3.5 h-3.5 text-slate-300 group-hover/name:text-brand-500 transition-colors"
                  aria-hidden="true"
                >
                  <path d="M2.695 14.763l-1.262 3.154a.5.5 0 00.65.65l3.155-1.262a4 4 0 001.343-.885L17.5 5.5a2.121 2.121 0 00-3-3L3.58 13.42a4 4 0 00-.885 1.343z" />
                </svg>
              </button>
            )}

            <div className="mt-1 flex items-center gap-2 text-xs flex-wrap">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium ${
                  over
                    ? "bg-rose-100 text-rose-700 border border-rose-200"
                    : almost
                      ? "bg-amber-100 text-amber-800 border border-amber-200"
                      : "bg-slate-100 text-slate-600 border border-brand-100"
                }`}
                title={`Usadení / kapacita · ${shapeLabel}`}
              >
                👥 {seated}/{table.capacity}
                {over && <span className="ml-0.5">⚠︎</span>}
              </span>
              {isRect && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-100 text-[11px] font-medium"
                  title="Rozmery obdĺžnika (dlhá × krátka strana)"
                >
                  {table.seatsLong ?? "?"} × {table.seatsShort ?? "?"}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-0.5">
          <button
            type="button"
            ref={setHandleRef}
            {...handleAttributes}
            {...handleListeners}
            className="w-7 h-7 grid place-items-center rounded-full text-slate-400 hover:text-brand-700 hover:bg-brand-50 transition-colors cursor-grab active:cursor-grabbing touch-none"
            aria-label="Presunúť stôl (pusti na iný stôl = výmena)"
            title="Presunúť stôl (pusti na iný stôl = výmena)"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
              <circle cx="7" cy="4.5" r="1.5" />
              <circle cx="13" cy="4.5" r="1.5" />
              <circle cx="7" cy="10" r="1.5" />
              <circle cx="13" cy="10" r="1.5" />
              <circle cx="7" cy="15.5" r="1.5" />
              <circle cx="13" cy="15.5" r="1.5" />
            </svg>
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="w-7 h-7 grid place-items-center rounded-full text-slate-400 hover:text-brand-700 hover:bg-brand-50 transition-colors"
            aria-label="Upraviť stôl (tvar, kapacita)"
            title="Upraviť stôl (tvar, kapacita)"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
              <path d="M2.695 14.763l-1.262 3.154a.5.5 0 00.65.65l3.155-1.262a4 4 0 001.343-.885L17.5 5.5a2.121 2.121 0 00-3-3L3.58 13.42a4 4 0 00-.885 1.343z" />
            </svg>
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="w-7 h-7 grid place-items-center rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
            aria-label="Zmazať stôl"
            title="Zmazať stôl"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
              <path
                fillRule="evenodd"
                d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.52.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Vizualizácia stola — tvar + miesta ako samostatné drop zóny.
          Celá karta je zároveň droppable (fallback: hodenie „niekam na
          stôl" sa v SeatingBoard premení na prvé voľné miesto). */}
      <TableLayout table={table} guests={guests} />
    </div>
  );
}

/** Mini ikonka tvaru stola (circle / rectangle). */
function ShapeIcon({ shape }: { shape: SeatingTable["shape"] }) {
  if (shape === "rectangle") {
    return (
      <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5" aria-hidden="true">
        <rect x="2" y="6" width="16" height="8" rx="1.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5" aria-hidden="true">
      <circle cx="10" cy="10" r="7" />
    </svg>
  );
}
