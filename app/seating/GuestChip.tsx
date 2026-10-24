"use client";

import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";

import { categoryMeta } from "@/app/guests/categories";
import { useCategories } from "@/app/guests/CategoriesContext";
import type { Guest } from "@/db/schema";

import { isCoupleId } from "./couple";

/** Ženích a nevesta — zlatý chip s prsteňom, nech v pláne vyniknú. */
const COUPLE_META = {
  chipBg: "bg-amber-100",
  chipText: "text-amber-900",
  chipBorder: "border-amber-300 ring-1 ring-amber-200",
};

/**
 * Malý farebný „chip" s menom hosťa — základná jednotka drag & dropu
 * na /seating stránke.
 *
 * Prečo re-usujeme farebnú paletu z /guests `CATEGORY_COLORS`?
 * Konzistencia — admin má v hlave, že „rose = rodina nevesty",
 * a chce túto asociáciu vidieť aj v zasadacom pláne. Nevystavujeme
 * mu druhú farebnú mapu, ktorú by si musel zapamätať.
 *
 * `dragging=true` je použité v `DragOverlay` — vtedy chip nemá
 * hookovaný `useDraggable` (je to len vizuálna kópia nad kurzorom),
 * a stylujeme ho mierne inak (tieň, mierna rotácia).
 */
export default function GuestChip({
  guest,
  dragging = false,
  compact = false,
  wrap = false,
}: {
  guest: Guest;
  /** Ak true, vykreslíme statickú overlay verziu bez draggable hooku. */
  dragging?: boolean;
  /** Kompaktná verzia — menší padding/text, pre miesta pri stole. */
  compact?: boolean;
  /** Dlhé meno sa zalomí do ďalšieho riadka namiesto „…" (okrúhle stoly). */
  wrap?: boolean;
}) {
  const categories = useCategories();
  const isCouple = isCoupleId(guest.id);
  const meta = isCouple ? COUPLE_META : categoryMeta(categories, guest.categoryId);

  // `dragging` prop (z overlay) → nepoužívame useDraggable. Inak áno.
  // ESLint conditional-hook warning je tu OK, lebo `dragging` sa
  // nemení počas života inštancie (overlay verzus grid sú dva
  // fyzicky odlišné remounty), preto podmienené volanie hooku je
  // bezpečné. React by aj tak warnoval, tak držíme dve vetvy renderu.
  if (dragging) {
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border shadow-lg cursor-grabbing ${meta.chipBg} ${meta.chipText} ${meta.chipBorder} rotate-[-2deg] scale-105`}
      >
        {isCouple && <span aria-hidden="true">💍</span>}
        {guest.isChild && <span aria-hidden="true">🧒</span>}
        <span>{guest.name}</span>
      </div>
    );
  }

  return <DraggableChip guest={guest} meta={meta} compact={compact} wrap={wrap} />;
}

function DraggableChip({
  guest,
  meta,
  compact,
  wrap,
}: {
  guest: Guest;
  meta: { chipBg: string; chipText: string; chipBorder: string };
  compact: boolean;
  wrap: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: guest.id });

  const sizing = compact
    ? "px-2 py-0.5 text-[11px] gap-1 max-w-[5rem]"
    : "px-2.5 py-1 text-xs gap-1.5 max-w-[10rem]";

  return (
    <button
      ref={setNodeRef}
      type="button"
      // `touch-action: none` je nutné pre mobile — bez toho by browser
      // ťahanie interpretoval ako scroll a drag by sa nikdy nespustil.
      style={{
        transform: CSS.Translate.toString(transform),
        touchAction: "none",
      }}
      className={`inline-flex items-center ${wrap ? "rounded-xl text-center leading-tight" : "rounded-full"} font-medium border cursor-grab active:cursor-grabbing select-none transition-shadow ${sizing} ${meta.chipBg} ${meta.chipText} ${meta.chipBorder} ${isDragging ? "opacity-30" : "hover:shadow-sm"}`}
      title={guest.name}
      {...listeners}
      {...attributes}
    >
      {isCoupleId(guest.id) && <span aria-hidden="true">💍</span>}
      {guest.isChild && <span aria-hidden="true">🧒</span>}
      <span className={wrap ? "break-words min-w-0" : "truncate"}>{guest.name}</span>
    </button>
  );
}
