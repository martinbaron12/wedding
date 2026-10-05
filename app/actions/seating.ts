"use server";

import { asc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import {
  guests,
  seatingTables,
  type Guest,
  type SeatingTable,
} from "@/db/schema";

/**
 * Zjednotený payload pre /seating stránku:
 *  - všetky stoly zoradené podľa `orderIndex`
 *  - všetci hostia zoradení podľa `seatingOrderIndex` (poradie
 *    v rámci ich kontajneru — stola alebo poolu), pri rovnakom
 *    poradí fallback na `id`. Grupovanie do stolov robí UI.
 *
 * Jedno paralelné fetchnutie, filtrovanie / grupovanie robíme až v UI
 * (dátové objemy sú malé — desiatky hostí, jednotky stolov).
 */
export async function getSeatingData(): Promise<{
  tables: SeatingTable[];
  guests: Guest[];
}> {
  const [tables, guestRows] = await Promise.all([
    db
      .select()
      .from(seatingTables)
      .orderBy(asc(seatingTables.orderIndex), asc(seatingTables.id)),
    db
      .select()
      .from(guests)
      .orderBy(asc(guests.seatingOrderIndex), asc(guests.id)),
  ]);
  return { tables, guests: guestRows };
}

/**
 * Vytvorí nový stôl. `orderIndex` = max+1 (nový stôl na koniec).
 * `capacity` má rozumný default 8; admin ho vie hneď zmeniť inline.
 */
export async function createSeatingTable(input: {
  name: string;
  capacity?: number;
}): Promise<SeatingTable> {
  const name = input.name.trim().slice(0, 100);
  if (!name) throw new Error("Názov stola je povinný.");

  const capacity =
    typeof input.capacity === "number" && input.capacity > 0
      ? Math.min(50, Math.floor(input.capacity))
      : 8;

  const [{ maxOrder }] = await db
    .select({
      maxOrder: sql<number>`COALESCE(MAX(${seatingTables.orderIndex}), -1)`,
    })
    .from(seatingTables);

  const [inserted] = await db
    .insert(seatingTables)
    .values({ name, capacity, orderIndex: Number(maxOrder) + 1 })
    .returning();

  revalidatePath("/seating");
  return inserted;
}

/**
 * Inline update mena alebo kapacity stola. Aspoň jedno pole musí byť
 * v `patch`.
 */
export async function updateSeatingTable(
  id: number,
  patch: { name?: string; capacity?: number },
): Promise<SeatingTable> {
  const values: { name?: string; capacity?: number } = {};

  if (patch.name !== undefined) {
    const trimmed = patch.name.trim().slice(0, 100);
    if (!trimmed) throw new Error("Názov stola nesmie byť prázdny.");
    values.name = trimmed;
  }
  if (patch.capacity !== undefined) {
    if (!Number.isFinite(patch.capacity) || patch.capacity <= 0) {
      throw new Error("Kapacita musí byť kladné číslo.");
    }
    values.capacity = Math.min(50, Math.floor(patch.capacity));
  }

  if (Object.keys(values).length === 0) {
    throw new Error("Nič sa nezmenilo.");
  }

  const [updated] = await db
    .update(seatingTables)
    .set(values)
    .where(eq(seatingTables.id, id))
    .returning();

  revalidatePath("/seating");
  return updated;
}

/**
 * Zmaže stôl. Vďaka FK `ON DELETE SET NULL` sa hostia priradení
 * k tomuto stolu automaticky vrátia do poolu „Nezasadení".
 */
export async function deleteSeatingTable(id: number): Promise<void> {
  await db.delete(seatingTables).where(eq(seatingTables.id, id));
  revalidatePath("/seating");
}

/**
 * Priradenie / odobratie hosťa zo stola. `tableId = null` znamená
 * presun späť do poolu „Nezasadení".
 *
 * Poznámka: nový drag & drop používa `reorderSeating`, ktorý
 * jednou atomickou akciou vyrieši aj poradie v rámci kontajneru.
 * Túto funkciu ponechávame pre spätnú kompatibilitu / prípadné
 * jednorazové priradenia z inej UI (napr. z /guests riadku).
 */
export async function assignGuestToTable(
  guestId: number,
  tableId: number | null,
): Promise<void> {
  await db
    .update(guests)
    .set({ seatingTableId: tableId, editedAt: new Date() })
    .where(eq(guests.id, guestId));

  revalidatePath("/seating");
  // Zmena zasadania sa dotýka aj /guests (v riadku môžeme neskôr zobraziť
  // stôl) — pre istotu revaliduj aj tam, je to lacné.
  revalidatePath("/guests");
}

/**
 * Atomický „bulk" update zasadania — nastaví hosťom naraz `seatingTableId`
 * aj `seatingOrderIndex` podľa dodaného payloadu. Používa sa po každom
 * úspešnom drag & drop-e v /seating.
 *
 * Klient posiela iba tých hostí, ktorých kontajner alebo poradie sa
 * zmenilo (typicky 2 celé kontajnery = zdrojový + cieľový). Server ich
 * prehodí do dvoch atomických `UPDATE ... CASE ... END` (neon-http
 * nemá transakcie, ale CASE update je atomický na úrovni jednej
 * query).
 */
export async function reorderSeating(
  updates: Array<{
    guestId: number;
    seatingTableId: number | null;
    seatingOrderIndex: number;
  }>,
): Promise<void> {
  if (updates.length === 0) return;

  const ids = updates.map((u) => u.guestId);

  const tableCases = sql.join(
    updates.map(
      (u) =>
        sql`WHEN ${guests.id} = ${u.guestId} THEN ${u.seatingTableId}::int`,
    ),
    sql` `,
  );
  const orderCases = sql.join(
    updates.map(
      (u) => sql`WHEN ${guests.id} = ${u.guestId} THEN ${u.seatingOrderIndex}`,
    ),
    sql` `,
  );

  await db
    .update(guests)
    .set({
      seatingTableId: sql`CASE ${tableCases} ELSE ${guests.seatingTableId} END`,
      seatingOrderIndex: sql`CASE ${orderCases} ELSE ${guests.seatingOrderIndex} END`,
      editedAt: new Date(),
    })
    .where(inArray(guests.id, ids));

  revalidatePath("/seating");
  revalidatePath("/guests");
}

/**
 * Bulk reorder stolov (drag & drop v mriežke).
 * Rovnaký atomický `UPDATE ... CASE ... END` trik ako pri `reorderGuests`
 * — na Neon HTTP driveri nemáme transakcie.
 */
export async function reorderSeatingTables(orderedIds: number[]): Promise<void> {
  if (orderedIds.length === 0) return;

  const cases = sql.join(
    orderedIds.map((id, idx) => sql`WHEN ${seatingTables.id} = ${id} THEN ${idx}`),
    sql` `,
  );

  await db
    .update(seatingTables)
    .set({
      orderIndex: sql`CASE ${cases} ELSE ${seatingTables.orderIndex} END`,
    })
    .where(inArray(seatingTables.id, orderedIds));

  revalidatePath("/seating");
}
