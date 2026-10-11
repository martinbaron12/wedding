"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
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
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";

import {
  deleteSeatingTable,
  reorderSeating,
  reorderSeatingTables,
  updateSeatingTable,
} from "@/app/actions/seating";
import ConfirmDialog from "@/app/guests/ConfirmDialog";
import type { Guest, SeatingTable } from "@/db/schema";

import GuestChip from "./GuestChip";
import { reseatAfterCapacityChange } from "./seatGeometry";
import TableCard from "./TableCard";
import TableFormModal from "./TableFormModal";
import UnassignedPool from "./UnassignedPool";

/** Prefix draggable id úchytu stola (viď TableCard). */
const TABLE_DRAG_PREFIX = "tabledrag-";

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
  /** ID stola, ktorý sa práve ťahá za úchyt (výmena poradia stolov). */
  const [activeTableId, setActiveTableId] = useState<number | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  /** ID stola, ktorý práve editujeme cez modal (`null` = modal zatvorený). */
  const [editingTableId, setEditingTableId] = useState<number | null>(null);
  /** ID stola, pre ktorý je otvorený confirm na zmazanie. */
  const [deletingTableId, setDeletingTableId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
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

  /**
   * Collision strategy: seat má prioritu pred stolom aj pool-om.
   * Prečo vlastná funkcia?
   *  - Konkrétny `seat-<t>-<i>` droppable je vnútri `table-<t>` droppable,
   *    takže pointerWithin vracia obidve → chceme vždy vyhrať seat.
   *  - Fallback zostáva štandardný pointerWithin pre „table" / „unassigned".
   *  - Pri ťahaní celého stola rátame iba karty iných stolov.
   */
  const seatFirstCollision: CollisionDetection = useCallback((args) => {
    const hits = pointerWithin(args);
    const activeKey = String(args.active.id);
    if (activeKey.startsWith(TABLE_DRAG_PREFIX)) {
      const self = `table-${activeKey.slice(TABLE_DRAG_PREFIX.length)}`;
      return hits.filter((h) => {
        const id = String(h.id);
        return id.startsWith("table-") && id !== self;
      });
    }
    const seatHits = hits.filter((h) => String(h.id).startsWith("seat-"));
    return seatHits.length > 0 ? seatHits : hits;
  }, []);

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

  const activeTable =
    activeTableId != null ? tables.find((t) => t.id === activeTableId) ?? null : null;

  function handleDragStart(e: DragStartEvent) {
    const key = String(e.active.id);
    if (key.startsWith(TABLE_DRAG_PREFIX)) {
      setActiveTableId(Number(key.slice(TABLE_DRAG_PREFIX.length)));
      return;
    }
    setActiveId(Number(e.active.id));
  }

  /**
   * Výmena dvoch stolov v poradí — ťahaný stôl a stôl, na ktorý ho
   * pustili, si vymenia pozície. Optimisticky, rollback pri chybe.
   */
  function handleTableSwap(e: DragEndEvent) {
    setActiveTableId(null);
    const overId = e.over ? String(e.over.id) : "";
    if (!overId.startsWith("table-")) return;

    const fromId = Number(String(e.active.id).slice(TABLE_DRAG_PREFIX.length));
    const toId = Number(overId.slice("table-".length));
    const from = tables.findIndex((t) => t.id === fromId);
    const to = tables.findIndex((t) => t.id === toId);
    if (from < 0 || to < 0 || from === to) return;

    const prev = tables;
    const next = [...tables];
    [next[from], next[to]] = [next[to], next[from]];
    setTables(next);

    startTransition(async () => {
      try {
        await reorderSeatingTables(next.map((t) => t.id));
      } catch (err) {
        console.error("Table reorder failed", err);
        setTables(prev); // rollback
      }
    });
  }

  /**
   * Drag & drop end handler. Rozlišuje 3 typy drop zón:
   *
   *  1. `seat-<tableId>-<index>` — konkrétne miesto pri stole.
   *     - Ak voľné → hosť ide tam.
   *     - Ak obsadené → SWAP: pôvodný obyvateľ sa presunie na miesto,
   *       odkiaľ prišiel dragovaný hosť (ak prišiel z poolu, pôvodný
   *       obyvateľ ide do poolu).
   *
   *  2. `table-<id>` — kdekoľvek na karte stola (nie na konkrétnom
   *     mieste). Nájdeme prvé voľné miesto (najnižší voľný index) a
   *     posadíme hosťa tam. Ak nie je voľné (stôl plný) → ide na
   *     „overflow" index = capacity (hostia nad kapacitu sa zobrazia
   *     v spodnej warn sekcii).
   *
   *  3. `unassigned` — vrátenie do poolu „Nezasadení".
   *
   * Vo všetkých prípadoch pošleme bulk atomický update cez
   * `reorderSeating`, ktorý zvládne aj dvojicu (swap).
   */
  function handleDragEnd(e: DragEndEvent) {
    if (String(e.active.id).startsWith(TABLE_DRAG_PREFIX)) {
      handleTableSwap(e);
      return;
    }
    setActiveId(null);
    const { active, over } = e;
    if (!over) return;

    const guestId = Number(active.id);
    const guest = guestList.find((g) => g.id === guestId);
    if (!guest) return;

    const overId = String(over.id);
    let targetTableId: number | null;
    let targetIndex: number;
    let displaced: Guest | null = null; // obyvateľ cieľového miesta (swap)

    if (overId === "unassigned") {
      targetTableId = null;
      targetIndex = 0; // pool ignoruje index
    } else if (overId.startsWith("seat-")) {
      // "seat-<tableId>-<index>"
      const rest = overId.slice("seat-".length);
      const dash = rest.indexOf("-");
      if (dash < 0) return;
      targetTableId = Number(rest.slice(0, dash));
      targetIndex = Number(rest.slice(dash + 1));
      if (!Number.isFinite(targetTableId) || !Number.isFinite(targetIndex)) return;

      // Nájdi existujúceho obyvateľa toho istého miesta.
      displaced =
        guestList.find(
          (g) =>
            g.id !== guest.id &&
            g.seatingTableId === targetTableId &&
            g.seatingOrderIndex === targetIndex,
        ) ?? null;
    } else if (overId.startsWith("table-")) {
      // Dropnuté na kartu stola ale nie na konkrétne miesto → auto-posaď
      // na prvé voľné miesto. Ak je plno, pošli ako overflow (index =
      // capacity, kam sa v UI nedostane, zobrazí sa v warn sekcii).
      targetTableId = Number(overId.slice("table-".length));
      const table = tables.find((t) => t.id === targetTableId);
      if (!table) return;

      const occupied = new Set<number>();
      for (const g of guestList) {
        if (g.id === guest.id) continue;
        if (g.seatingTableId === targetTableId) occupied.add(g.seatingOrderIndex);
      }
      // Hľadáme najnižší voľný index v [0, capacity).
      let firstFree = -1;
      for (let i = 0; i < table.capacity; i++) {
        if (!occupied.has(i)) {
          firstFree = i;
          break;
        }
      }
      targetIndex = firstFree >= 0 ? firstFree : table.capacity; // overflow
    } else {
      return;
    }

    // No-op guard: hosť je už presne tam.
    if (
      guest.seatingTableId === targetTableId &&
      guest.seatingOrderIndex === targetIndex &&
      !displaced
    ) {
      return;
    }

    // Postav bulk update. Pre swap: pôvodný obyvateľ ide na miesto, kde
    // bol dragovaný hosť (alebo do poolu, ak hosť prišiel z poolu).
    const updates: Array<{
      guestId: number;
      seatingTableId: number | null;
      seatingOrderIndex: number;
    }> = [
      {
        guestId: guest.id,
        seatingTableId: targetTableId,
        seatingOrderIndex: targetIndex,
      },
    ];

    if (displaced) {
      updates.push({
        guestId: displaced.id,
        seatingTableId: guest.seatingTableId,
        seatingOrderIndex: guest.seatingOrderIndex,
      });
    }

    // Optimistic update
    const prev = guestList;
    setGuestList((list) =>
      list.map((g) => {
        for (const u of updates) {
          if (g.id === u.guestId) {
            return {
              ...g,
              seatingTableId: u.seatingTableId,
              seatingOrderIndex: u.seatingOrderIndex,
            };
          }
        }
        return g;
      }),
    );

    startTransition(async () => {
      try {
        await reorderSeating(updates);
      } catch (err) {
        console.error("Seat assignment failed", err);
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

  /**
   * Callback po úspešnom uložení z TableFormModal v edit režime.
   * Server vracia celý aktualizovaný riadok vrátane prepočítanej
   * kapacity (dôležité pre rectangle, kde capacity = 2·long + 2·short).
   *
   * Ak sa kapacita zmenšila, server presadil hostí zo zaniknutých miest
   * na voľné miesta stola (a len zvyšok do poolu). Odzrkadlíme to aj
   * v local state-e rovnakou funkciou — bez čakania na router.refresh.
   */
  function handleTableUpdated(updated: SeatingTable) {
    setTables((t) => t.map((x) => (x.id === updated.id ? updated : x)));
    setGuestList((list) => {
      const moves = new Map(
        reseatAfterCapacityChange(
          updated.id,
          list.filter((g) => g.seatingTableId === updated.id),
          updated.capacity,
        ).map((u) => [u.guestId, u]),
      );
      return list.map((g) => {
        const u = moves.get(g.id);
        return u
          ? { ...g, seatingTableId: u.seatingTableId, seatingOrderIndex: u.seatingOrderIndex }
          : g;
      });
    });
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

  /**
   * Potvrdí zmazanie stola, ktorý je aktuálne v `deletingTableId`.
   * Volá sa z ConfirmDialog-u, nikdy priamo z karty — karta len
   * nastaví `deletingTableId` cez `onDelete`.
   */
  async function confirmDeleteTable() {
    const id = deletingTableId;
    if (id == null) return;

    const table = tables.find((t) => t.id === id);
    if (!table) {
      setDeletingTableId(null);
      return;
    }

    setIsDeleting(true);
    // Optimistic: odstráň stôl + vráť jeho hostí do poolu.
    const prevTables = tables;
    const prevGuests = guestList;
    setTables((t) => t.filter((x) => x.id !== id));
    setGuestList((list) =>
      list.map((g) => (g.seatingTableId === id ? { ...g, seatingTableId: null } : g)),
    );
    try {
      await deleteSeatingTable(id);
      setDeletingTableId(null);
    } catch (err) {
      console.error(err);
      setTables(prevTables);
      setGuestList(prevGuests);
      alert(err instanceof Error ? err.message : "Mazanie zlyhalo.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <DndContext
      id="seating-dnd"
      sensors={sensors}
      // Vlastná collision stratégia: seat-level droppables majú prioritu
      // pred table-level, aby sa dalo spoľahlivo mieriť na konkrétne
      // miesto. Fallback je pointerWithin (dobré pre veľké stôl/pool
      // kontajnery).
      collisionDetection={seatFirstCollision}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => {
        setActiveId(null);
        setActiveTableId(null);
      }}
    >
      <div className="max-w-7xl mx-auto">
        <UnassignedPool guests={byTable.unassigned} />
      </div>

      <div className="mt-6 max-w-7xl mx-auto flex items-center justify-between gap-3 flex-wrap">
        <h2 className="font-serif text-2xl text-brand-900">
          Stoly{" "}
          <span className="text-slate-400 text-base align-middle">
            · {tables.length}
          </span>
        </h2>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-brand-600 text-white text-sm font-medium shadow-sm shadow-brand-500/20 hover:bg-brand-700 hover:shadow-md active:scale-95 transition-all"
        >
          <span aria-hidden="true">＋</span>
          <span>Pridať stôl</span>
        </button>
      </div>

      {tables.length === 0 ? (
        <p className="mt-6 p-8 text-center text-slate-500 bg-white border border-dashed border-brand-200 rounded-3xl">
          Zatiaľ tu nie sú žiadne stoly. Klikni na „Pridať stôl&ldquo;.
        </p>
      ) : (
        // flex-wrap namiesto gridu — každá karta má svoju „prirodzenú"
        // šírku podľa počtu miest (viď TableLayout.getIdealLayoutSize).
        // Veľký stôl zaberie viac priestoru, malý sa pekne zmestí vedľa.
        // Na mobile sa karty jednoducho skladajú pod seba (max-w-full).
        <div className="mt-4 flex flex-wrap justify-center gap-4 items-start">
          {tables.map((t) => (
            <TableCard
              key={t.id}
              table={t}
              guests={byTable.map.get(t.id) ?? []}
              onRename={(name) => handleRenameTable(t.id, name)}
              onEdit={() => setEditingTableId(t.id)}
              onDelete={() => setDeletingTableId(t.id)}
            />
          ))}
        </div>
      )}

      <DragOverlay dropAnimation={null}>
        {activeGuest ? (
          <GuestChip guest={activeGuest} dragging />
        ) : activeTable ? (
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border-2 border-brand-400 shadow-lg font-serif text-lg text-brand-900 cursor-grabbing rotate-[-2deg]">
            {activeTable.name}
          </div>
        ) : null}
      </DragOverlay>

      {/* Create modal */}
      <TableFormModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onSaved={handleTableCreated}
        mode={{ kind: "create", defaultName: `Stôl ${tables.length + 1}` }}
      />

      {/* Edit modal — montujeme len keď existuje editovaný stôl, aby sa
          formulár správne resetoval pri každom „otvor iný stôl". */}
      {editingTableId != null &&
        (() => {
          const t = tables.find((x) => x.id === editingTableId);
          if (!t) return null;
          return (
            <TableFormModal
              key={t.id}
              open={true}
              onClose={() => setEditingTableId(null)}
              onSaved={handleTableUpdated}
              mode={{ kind: "edit", table: t }}
            />
          );
        })()}

      {/* Delete confirm — nahrádza natívny window.confirm. Správa je
          dynamická: ak stôl má hostí, upozorníme na ich presun do poolu. */}
      {(() => {
        const t =
          deletingTableId != null
            ? tables.find((x) => x.id === deletingTableId)
            : null;
        const seatedCount =
          deletingTableId != null
            ? byTable.map.get(deletingTableId)?.length ?? 0
            : 0;
        return (
          <ConfirmDialog
            open={deletingTableId != null}
            variant="danger"
            title="Zmazať stôl?"
            message={
              <>
                Naozaj chceš zmazať stôl{" "}
                <span className="font-semibold text-slate-800">
                  „{t?.name ?? ""}&ldquo;
                </span>
                ?
                {seatedCount > 0 && (
                  <span className="block mt-2 text-amber-700">
                    {seatedCount}{" "}
                    {seatedCount === 1
                      ? "hosť sa presunie"
                      : seatedCount < 5
                        ? "hostia sa presunú"
                        : "hostí sa presunie"}{" "}
                    do poolu „Nezasadení&ldquo;.
                  </span>
                )}
              </>
            }
            confirmLabel="Zmazať"
            cancelLabel="Zrušiť"
            isBusy={isDeleting}
            onConfirm={confirmDeleteTable}
            onCancel={() => {
              if (!isDeleting) setDeletingTableId(null);
            }}
          />
        );
      })()}
    </DndContext>
  );
}
