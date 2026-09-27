"use client";

import { useMemo, useState, useTransition } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  MouseSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  pointerWithin,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";

import {
  assignGuestToTable,
  deleteSeatingTable,
  updateSeatingTable,
} from "@/app/actions/seating";
import type { Guest, SeatingTable } from "@/db/schema";

import AddTableModal from "./AddTableModal";
import GuestChip from "./GuestChip";
import UnassignedPool from "./UnassignedPool";
import TableCard from "./TableCard";

/**
 * Kompletný drag & drop board pre zasadací poriadok.
 *
 * Prečo je celý DnD tu (a nie rozseknutý na malé súbory s vlastnými
 * kontextami)?
 *  - Chceme jeden `DndContext` na celú stránku, aby sa dalo ťahať
 *    medzi ľubovoľnými dvoma kontajnermi (pool ↔ stôl A ↔ stôl B).
 *  - `DragOverlay` musí byť súčasťou toho istého DndContextu, aby
 *    počas dragu vykreslil „lietajúcu" verziu chip-u nad kurzorom.
 *  - Zmeny stavu (priradenie hosťa → stôl) sa odosielajú optimisticky
 *    a rollbackujú pri chybe servera.
 */
export default function SeatingBoard({
  initialTables,
  initialGuests,
}: {
  initialTables: SeatingTable[];
  initialGuests: Guest[];
}) {
  const [tables, setTables] = useState<SeatingTable[]>(initialTables);
  const [guestList, setGuestList] = useState<Guest[]>(initialGuests);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [, startTransition] = useTransition();

  // Sync z prop pri router.refresh() — rovnaký pattern ako v /guests
  // SortableGuestsTable. Bez `useEffect`, prev/state porovnanie.
  const [prevTables, setPrevTables] = useState(initialTables);
  if (prevTables !== initialTables) {
    setPrevTables(initialTables);
    setTables(initialTables);
  }
  const [prevGuests, setPrevGuests] = useState(initialGuests);
  if (prevGuests !== initialGuests) {
    setPrevGuests(initialGuests);
    setGuestList(initialGuests);
  }

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      // Rovnaké nastavenie ako /guests — mobil najprv scrolluje, drag
      // sa spustí až po krátkom podržaní.
      activationConstraint: { delay: 200, tolerance: 8 },
    }),
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  // Predpočítané mapy pre O(1) lookup pri renderi.
  const byTable = useMemo(() => {
    const map = new Map<number, Guest[]>();
    for (const t of tables) map.set(t.id, []);
    const unassigned: Guest[] = [];
    for (const g of guestList) {
      if (g.seatingTableId == null) {
        unassigned.push(g);
      } else {
        const arr = map.get(g.seatingTableId);
        if (arr) arr.push(g);
        else unassigned.push(g); // stôl medzičasom zmizol
      }
    }
    return { map, unassigned };
  }, [guestList, tables]);

  const activeGuest =
    activeId != null ? guestList.find((g) => g.id === activeId) ?? null : null;

  function handleDragStart(e: DragStartEvent) {
    setActiveId(Number(e.active.id));
  }

  function handleDragEnd(e: DragEndEvent) {
    setActiveId(null);
    const { active, over } = e;
    if (!over) return;

    const guestId = Number(active.id);
    // `over.id` je buď "unassigned" alebo "table-<id>" (viď TableCard /
    // UnassignedPool droppable id-čka). Parsujeme jednotne.
    const overId = String(over.id);
    let targetTableId: number | null = null;
    if (overId === "unassigned") {
      targetTableId = null;
    } else if (overId.startsWith("table-")) {
      targetTableId = Number(overId.slice("table-".length));
    } else {
      return;
    }

    const guest = guestList.find((g) => g.id === guestId);
    if (!guest) return;
    if (guest.seatingTableId === targetTableId) return; // no-op

    // Optimistic update
    const prev = guestList;
    setGuestList((list) =>
      list.map((g) =>
        g.id === guestId ? { ...g, seatingTableId: targetTableId } : g,
      ),
    );

    startTransition(async () => {
      try {
        await assignGuestToTable(guestId, targetTableId);
      } catch (err) {
        console.error("Assign failed", err);
        setGuestList(prev); // rollback
      }
    });
  }

  function handleTableCreated(created: SeatingTable) {
    // Optimisticky pripneme na koniec zoznamu — server už vrátil ID.
    // Bez router.refresh(), aby sme nezhodili prípadné rozrobené
    // optimistické zmeny priradení hostí.
    setTables((t) => [...t, created]);
  }

  async function handleRenameTable(id: number, name: string) {
    // Optimistic
    const prev = tables;
    setTables((t) => t.map((x) => (x.id === id ? { ...x, name } : x)));
    try {
      await updateSeatingTable(id, { name });
    } catch (err) {
      console.error(err);
      setTables(prev);
      alert(err instanceof Error ? err.message : "Ukladanie zlyhalo.");
    }
  }

  async function handleCapacityChange(id: number, capacity: number) {
    const prev = tables;
    setTables((t) => t.map((x) => (x.id === id ? { ...x, capacity } : x)));
    try {
      await updateSeatingTable(id, { capacity });
    } catch (err) {
      console.error(err);
      setTables(prev);
    }
  }

  async function handleDeleteTable(id: number) {
    const table = tables.find((t) => t.id === id);
    if (!table) return;
    const seated = byTable.map.get(id)?.length ?? 0;
    const confirmed = window.confirm(
      seated > 0
        ? `Zmazať stôl „${table.name}"? ${seated} hostí sa presunie do poolu „Nezasadení".`
        : `Zmazať stôl „${table.name}"?`,
    );
    if (!confirmed) return;

    // Optimistic: odstráň stôl + vráť jeho hostí do poolu.
    const prevTables = tables;
    const prevGuests = guestList;
    setTables((t) => t.filter((x) => x.id !== id));
    setGuestList((list) =>
      list.map((g) => (g.seatingTableId === id ? { ...g, seatingTableId: null } : g)),
    );
    try {
      await deleteSeatingTable(id);
    } catch (err) {
      console.error(err);
      setTables(prevTables);
      setGuestList(prevGuests);
      alert(err instanceof Error ? err.message : "Mazanie zlyhalo.");
    }
  }

  return (
    <DndContext
      id="seating-dnd"
      sensors={sensors}
      // `pointerWithin` funguje lepšie ako `closestCenter` pre veľké
      // droppable kontajnery (stoly) — trigger sa spustí len keď je
      // kurzor naozaj vnútri stola, nie iba „najbližšie k stredu".
      collisionDetection={pointerWithin}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <UnassignedPool guests={byTable.unassigned} />

      <div className="mt-6 flex items-center justify-between gap-3 flex-wrap">
        <h2 className="font-serif text-2xl text-sky-900">
          Stoly{" "}
          <span className="text-slate-400 text-base align-middle">
            · {tables.length}
          </span>
        </h2>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-sky-600 text-white text-sm font-medium shadow-sm shadow-sky-500/20 hover:bg-sky-700 hover:shadow-md active:scale-95 transition-all"
        >
          <span aria-hidden="true">＋</span>
          <span>Pridať stôl</span>
        </button>
      </div>

      {tables.length === 0 ? (
        <p className="mt-6 p-8 text-center text-slate-500 bg-white border border-dashed border-slate-300 rounded-2xl">
          Zatiaľ tu nie sú žiadne stoly. Klikni na „Pridať stôl&ldquo;.
        </p>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tables.map((t) => (
            <TableCard
              key={t.id}
              table={t}
              guests={byTable.map.get(t.id) ?? []}
              onRename={(name) => handleRenameTable(t.id, name)}
              onCapacityChange={(c) => handleCapacityChange(t.id, c)}
              onDelete={() => handleDeleteTable(t.id)}
            />
          ))}
        </div>
      )}

      <DragOverlay dropAnimation={null}>
        {activeGuest ? <GuestChip guest={activeGuest} dragging /> : null}
      </DragOverlay>

      <AddTableModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={handleTableCreated}
        defaultName={`Stôl ${tables.length + 1}`}
      />
    </DndContext>
  );
}
