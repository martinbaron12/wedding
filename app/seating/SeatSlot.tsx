"use client";

import { useDroppable } from "@dnd-kit/core";

import type { Guest } from "@/db/schema";

import GuestChip from "./GuestChip";

/**
 * Jedno konkrétne miesto pri stole (jedna stolička).
 *
 * Umiestnené absolútne v rámci vizualizácie stola (percentuálne
 * súradnice z `seatGeometry`). Je samostatný droppable → hosť sa dá
 * položiť presne naň. Ak je miesto obsadené, swapujeme (viď
 * `SeatingBoard.handleDragEnd`).
 *
 * Prázdne miesto = malý dashed krúžok s číslom. Obsadené = kompaktný
 * GuestChip.
 */
export default function SeatSlot({
  tableId,
  index,
  xPct,
  yPct,
  guest,
  wrap = false,
}: {
  tableId: number;
  /** 0-based pozícia v konvencii z `seatGeometry` (konzistentná s DB). */
  index: number;
  /** 0..100 — percento zľava v rámci kontajnera vizualizácie. */
  xPct: number;
  /** 0..100 — percento zhora. */
  yPct: number;
  guest: Guest | null;
  /** Dlhé meno sa zalomí namiesto „…" (okrúhly stôl). */
  wrap?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `seat-${tableId}-${index}`,
  });

  return (
    <div
      ref={setNodeRef}
      // Neviditeľný padding = väčšia hit area pre drag & drop. Vďaka tomu
      // sa dá spoľahlivo pustiť chip aj priamo na iný chip (swap), bez
      // toho aby užívateľ musel presne mieriť na malý ~80×24 px cieľ.
      // Flex zabezpečí, že chip (alebo prázdny krúžok) zostane
      // vycentrovaný presne na seat pozícii.
      className="absolute -translate-x-1/2 -translate-y-1/2 p-2 flex items-center justify-center"
      style={{ left: `${xPct}%`, top: `${yPct}%` }}
    >
      {guest ? (
        <div
          className={`rounded-full transition-shadow ${
            isOver
              ? "ring-2 ring-brand-500 ring-offset-2 ring-offset-white shadow-md scale-105"
              : ""
          }`}
          title={`Miesto ${index + 1} · ${guest.name}${isOver ? " · pustením sa hostia vymenia" : ""}`}
        >
          <GuestChip guest={guest} compact wrap={wrap} />
        </div>
      ) : (
        <div
          className={`w-7 h-7 grid place-items-center rounded-full border-2 border-dashed text-[10px] font-medium transition-colors ${
            isOver
              ? "border-brand-500 bg-brand-100 text-brand-700 scale-110"
              : "border-brand-200 bg-white/70 text-slate-400 hover:border-slate-400"
          }`}
          title={`Miesto ${index + 1} · voľné`}
        >
          {index + 1}
        </div>
      )}
    </div>
  );
}
