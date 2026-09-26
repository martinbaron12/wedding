"use client";

import { useState, useTransition } from "react";
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  MouseSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

import { reorderGuests } from "@/app/actions/guests";
import type { Guest, Invitation } from "@/db/schema";

import GuestRow from "./GuestRow";

/**
 * Kompletná sortable tabuľka hostí (obal + <table> + <thead> + <tbody>).
 *
 * Prečo je aj <table> tu (nie v page.tsx)?
 * @dnd-kit `DndContext` interne renderuje pomocné `<div>` elementy pre
 * accessibility (napr. skryté aria popisy). Ak by bol DndContext vnútri
 * `<table>`, tieto divs by sa dostali ako priami children tabuľky, čo je
 * nevalidné HTML → hydration error. Preto DndContext obaľuje celú tabuľku.
 */
export default function SortableGuestsTable({
  initialGuests,
  invitations,
  dragDisabled = false,
}: {
  initialGuests: Guest[];
  /** Zoznam všetkých pozvánok — na dropdown v `GuestRow`. */
  invitations: Invitation[];
  /**
   * Ak je true, drag & drop je vypnutý. Používa sa keď je aktívny filter —
   * pretože `reorderGuests` prepočítava `orderIndex` z 0..N-1 iba pre
   * viditeľných hostí, čo by pri filtrovaní pomiešalo poradie tých
   * skrytých. Namiesto zložitej logiky zákaz drag počas filtra.
   */
  dragDisabled?: boolean;
}) {
  const [items, setItems] = useState<Guest[]>(initialGuests);
  const [, startTransition] = useTransition();

  // Sync z `initialGuests` prop, keď sa zmení (napr. po router.refresh()
  // z modalu). Používame React "prev" pattern namiesto useEffect + setState,
  // aby sme sa vyhli kaskádovým renderom / ESLint anti-patternu.
  // Viď https://react.dev/learn/you-might-not-need-an-effect
  const [prevInitial, setPrevInitial] = useState(initialGuests);
  if (prevInitial !== initialGuests) {
    setPrevInitial(initialGuests);
    setItems(initialGuests);
  }

  const sensors = useSensors(
    // Desktop / mouse — 6px activation distance, aby sa dal riadok kliknúť
    // bez toho aby sa hneď začal ťahať.
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Mobile / touch — používame `delay` namiesto `distance`, aby prehliadač
    // najprv umožnil scroll (touch bez pohybu do 200ms nespustí drag),
    // ale po krátkom podržaní sa drag aktivuje. Bez tohto TouchSensora
    // (alebo bez `touch-action: none` na handle) mobilný Safari/Chrome
    // interpretuje ťahanie ako scroll a drag nikdy nezačne.
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 8 },
    }),
    // Fallback pre pen / hybrid zariadenia
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  function handleDragEnd(event: DragEndEvent) {
    if (dragDisabled) return; // safety net – malo by byť aj tak neaktívne
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = items.findIndex((g) => g.id === active.id);
    const newIndex = items.findIndex((g) => g.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const next = arrayMove(items, oldIndex, newIndex);
    setItems(next); // optimistic UI update

    startTransition(async () => {
      try {
        await reorderGuests(next.map((g) => g.id));
      } catch (e) {
        console.error("Reorder failed", e);
        setItems(items); // rollback
      }
    });
  }

  return (
    <DndContext
      id="guests-dnd"
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 text-slate-700 text-left">
            <tr>
              <th className="pl-3 pr-1 py-2 w-8"></th>
              <th className="px-2 py-2 text-xs">Meno</th>
              <th className="px-2 py-2 text-xs">Pozvánka</th>
              <th className="px-2 py-2 text-xs">Kategória</th>
              <th className="px-2 py-2 text-xs text-center">
                Pozvánka doručená
              </th>
              <th className="px-2 py-2 text-xs text-center">
                Potvrdené
              </th>
              <th className="px-3 py-2 text-xs text-right">Akcie</th>
            </tr>
          </thead>
          <SortableContext
            items={items.map((g) => g.id)}
            strategy={verticalListSortingStrategy}
          >
            <tbody>
              {items.map((g) => (
                <GuestRow
                  key={g.id}
                  guest={g}
                  invitations={invitations}
                  dragDisabled={dragDisabled}
                />
              ))}
            </tbody>
          </SortableContext>
        </table>
      </div>
    </DndContext>
  );
}
