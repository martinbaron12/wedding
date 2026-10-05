"use server";

import { and, asc, eq, gte, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import {
  guests,
  seatingTables,
  type Guest,
  type SeatingTable,
  type SeatingTableShape,
} from "@/db/schema";

/**
 * Normalizácia tvaru stola do konzistentnej trojice
 * `{ capacity, seatsLong, seatsShort }`.
 *
 *  - `circle`    – `capacity` zadáva admin priamo (ľudia dookola),
 *                  `seatsLong` / `seatsShort` sa vynulujú na NULL.
 *  - `rectangle` – `capacity` sa odvodí = 2·long + 2·short, aby
 *                  počítadlo „usadení/kapacita" sedelo s realitou.
 *
 * Vracia aj kontrolované hodnoty orezané na rozumný rozsah [1, 50]
 * (jedna strana obdĺžnika max 20 — stôl 2×20+2×20 = 80 je nereálny
 * svadobný stôl, ale rozsah necháme veľkorysý).
 */
function normalizeShape(input: {
  shape?: SeatingTableShape;
  capacity?: number;
  seatsLong?: number | null;
  seatsShort?: number | null;
}): { shape: SeatingTableShape; capacity: number; seatsLong: number | null; seatsShort: number | null } {
  const shape: SeatingTableShape = input.shape ?? "circle";

  if (shape === "rectangle") {
    const long = clampInt(input.seatsLong ?? 4, 1, 20);
    const short = clampInt(input.seatsShort ?? 1, 0, 20);
    const capacity = 2 * long + 2 * short;
    if (capacity <= 0) {
      throw new Error("Obdĺžnikový stôl musí mať aspoň 1 miesto.");
    }
    return {
      shape: "rectangle",
      capacity: clampInt(capacity, 1, 50),
      seatsLong: long,
      seatsShort: short,
    };
  }

  // circle (default)
  const capacity = clampInt(input.capacity ?? 8, 1, 50);
  return { shape: "circle", capacity, seatsLong: null, seatsShort: null };
}

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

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
 * Default = kruhový stôl na 8 ľudí (najčastejší svadobný setup).
 *
 * Pre `rectangle` sa `capacity` ignoruje a odvodí sa z `seatsLong`
 * a `seatsShort` (viď `normalizeShape`).
 */
export async function createSeatingTable(input: {
  name: string;
  shape?: SeatingTableShape;
  capacity?: number;
  seatsLong?: number | null;
  seatsShort?: number | null;
}): Promise<SeatingTable> {
  const name = input.name.trim().slice(0, 100);
  if (!name) throw new Error("Názov stola je povinný.");

  const shaped = normalizeShape(input);

  const [{ maxOrder }] = await db
    .select({
      maxOrder: sql<number>`COALESCE(MAX(${seatingTables.orderIndex}), -1)`,
    })
    .from(seatingTables);

  const [inserted] = await db
    .insert(seatingTables)
    .values({
      name,
      capacity: shaped.capacity,
      shape: shaped.shape,
      seatsLong: shaped.seatsLong,
      seatsShort: shaped.seatsShort,
      orderIndex: Number(maxOrder) + 1,
    })
    .returning();

  revalidatePath("/seating");
  return inserted;
}

/**
 * Inline update stola. Môže ísť o:
 *  - zmenu mena
 *  - zmenu tvaru (vtedy musí prísť aj celá nová konfigurácia kapacity /
 *    strán, aby bol riadok konzistentný)
 *  - zmenu samotnej kapacity (kruh) alebo rozmerov strán (obdĺžnik)
 *
 * Pri zmene kapacity bez explicitného `shape` sa použije aktuálny shape
 * z DB — admin tak môže inline upraviť „ľudia okolo" bez toho, aby
 * posielal celý tvar znova.
 */
export async function updateSeatingTable(
  id: number,
  patch: {
    name?: string;
    shape?: SeatingTableShape;
    capacity?: number;
    seatsLong?: number | null;
    seatsShort?: number | null;
  },
): Promise<SeatingTable> {
  const values: Partial<{
    name: string;
    shape: SeatingTableShape;
    capacity: number;
    seatsLong: number | null;
    seatsShort: number | null;
  }> = {};

  if (patch.name !== undefined) {
    const trimmed = patch.name.trim().slice(0, 100);
    if (!trimmed) throw new Error("Názov stola nesmie byť prázdny.");
    values.name = trimmed;
  }

  const touchesShape =
    patch.shape !== undefined ||
    patch.capacity !== undefined ||
    patch.seatsLong !== undefined ||
    patch.seatsShort !== undefined;

  if (touchesShape) {
    // Potrebujeme aktuálny shape, ak admin pošle iba kapacitu / stranu.
    const [current] = await db
      .select({
        shape: seatingTables.shape,
        capacity: seatingTables.capacity,
        seatsLong: seatingTables.seatsLong,
        seatsShort: seatingTables.seatsShort,
      })
      .from(seatingTables)
      .where(eq(seatingTables.id, id));

    if (!current) throw new Error("Stôl neexistuje.");

    const shaped = normalizeShape({
      shape: patch.shape ?? current.shape,
      capacity: patch.capacity ?? current.capacity,
      seatsLong:
        patch.seatsLong !== undefined ? patch.seatsLong : current.seatsLong,
      seatsShort:
        patch.seatsShort !== undefined ? patch.seatsShort : current.seatsShort,
    });

    values.shape = shaped.shape;
    values.capacity = shaped.capacity;
    values.seatsLong = shaped.seatsLong;
    values.seatsShort = shaped.seatsShort;
  }

  if (Object.keys(values).length === 0) {
    throw new Error("Nič sa nezmenilo.");
  }

  const [updated] = await db
    .update(seatingTables)
    .set(values)
    .where(eq(seatingTables.id, id))
    .returning();

  // Ak sa zmenšila kapacita, hostia s `seatingOrderIndex >= nová kapacita`
  // sa stávajú „overflow" (sedia na mieste, ktoré už neexistuje). Vrátime
  // ich do poolu „Nezasadení" aby bol stav konzistentný — admin ich vie
  // potiahnuť na nové voľné miesto.
  if (values.capacity !== undefined) {
    await db
      .update(guests)
      .set({ seatingTableId: null, editedAt: new Date() })
      .where(
        and(
          eq(guests.seatingTableId, id),
          gte(guests.seatingOrderIndex, values.capacity),
        ),
      );
  }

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
