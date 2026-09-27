"use client";

import { useState } from "react";
import { useDroppable } from "@dnd-kit/core";

import type { Guest, SeatingTable } from "@/db/schema";

import GuestChip from "./GuestChip";

/**
 * Vizuálna reprezentácia jedného svadobného stola v mriežke.
 *
 * Interakcie:
 *  - drop-zone (`useDroppable` s id `table-<id>`) — sem sa hádžu chipy
 *  - inline rename mena stola (dvojklik / click na názov → input)
 *  - +/- kapacita (kompaktné tlačidlá pri počítadle „usadených/kapacita")
 *  - delete (X vpravo hore) — hostí uvoľní späť do poolu
 *
 * Vizuálna metafora: obdĺžnikový stôl s bordom, počítadlom miest
 * a chipmi rozsypanými dnu. Zámerne nerobíme reálny „okrúhly stôl"
 * layout s pozíciami stoličiek — admin chce prehľad, nie floor plan.
 */
export default function TableCard({
  table,
  guests,
  onRename,
  onCapacityChange,
  onDelete,
}: {
  table: SeatingTable;
  guests: Guest[];
  onRename: (name: string) => void;
  onCapacityChange: (capacity: number) => void;
  onDelete: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `table-${table.id}` });
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(table.name);

  const seated = guests.length;
  const over = seated > table.capacity;
  const almost = !over && seated === table.capacity;

  function commitName() {
    const trimmed = nameDraft.trim();
    setEditingName(false);
    if (!trimmed || trimmed === table.name) {
      setNameDraft(table.name);
      return;
    }
    onRename(trimmed);
  }

  return (
    <div
      ref={setNodeRef}
      className={`relative rounded-2xl bg-white border-2 p-4 shadow-sm transition-all ${
        isOver
          ? "border-sky-500 bg-sky-50/70 shadow-md ring-2 ring-sky-200"
          : over
            ? "border-rose-300"
            : "border-slate-200"
      }`}
    >
      {/* Header: názov + kapacita + delete */}
      <div className="flex items-start justify-between gap-2 mb-3">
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
              className="w-full font-serif text-lg text-sky-900 bg-white border border-sky-300 rounded px-2 py-0.5 outline-none focus:ring-2 focus:ring-sky-200"
              maxLength={100}
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setNameDraft(table.name);
                setEditingName(true);
              }}
              className="font-serif text-lg text-sky-900 hover:text-sky-700 text-left truncate w-full"
              title="Klikni pre premenovanie"
            >
              {table.name}
            </button>
          )}

          <div className="mt-1 flex items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium ${
                over
                  ? "bg-rose-100 text-rose-700 border border-rose-200"
                  : almost
                    ? "bg-amber-100 text-amber-800 border border-amber-200"
                    : "bg-slate-100 text-slate-600 border border-slate-200"
              }`}
              title="Usadení / kapacita"
            >
              👥 {seated}/{table.capacity}
              {over && <span className="ml-0.5">⚠︎</span>}
            </span>
            <div className="inline-flex items-center border border-slate-200 rounded-full overflow-hidden text-slate-500">
              <button
                type="button"
                onClick={() => onCapacityChange(Math.max(1, table.capacity - 1))}
                className="px-2 py-0.5 hover:bg-slate-100 disabled:opacity-40"
                disabled={table.capacity <= 1}
                aria-label="Znížiť kapacitu"
                title="Znížiť kapacitu"
              >
                −
              </button>
              <button
                type="button"
                onClick={() => onCapacityChange(Math.min(50, table.capacity + 1))}
                className="px-2 py-0.5 hover:bg-slate-100 disabled:opacity-40"
                disabled={table.capacity >= 50}
                aria-label="Zvýšiť kapacitu"
                title="Zvýšiť kapacitu"
              >
                +
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onDelete}
          className="shrink-0 w-7 h-7 grid place-items-center rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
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

      {/* Guests area — vždy má min-výšku aby bol drop cieľ dostatočne veľký */}
      <div className="min-h-[80px] rounded-xl bg-slate-50/60 border border-dashed border-slate-200 p-2 flex flex-wrap gap-1.5 content-start">
        {guests.length === 0 ? (
          <p className="text-xs text-slate-400 italic self-center mx-auto">
            Pretiahni sem hosťa
          </p>
        ) : (
          guests.map((g) => <GuestChip key={g.id} guest={g} />)
        )}
      </div>
    </div>
  );
}
