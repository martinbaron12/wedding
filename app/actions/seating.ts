"use server";

import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/app/lib/auth";
import { db } from "@/db";
import {
  guests,
  seatingCouple,
  seatingRoom,
  seatingTables,
  type Guest,
  type SeatingCoupleMember,
  type SeatingTable,
  type SeatingTableShape,
} from "@/db/schema";
import {
  coupleIdFromRole,
  coupleRoleFromId,
  isCoupleId,
} from "@/app/seating/couple";
import { reseatAfterCapacityChange } from "@/app/seating/seatGeometry";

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
 * Overí, že všetky (nenullové) stoly patria svadbe — inak by sa hosť
 * dal posadiť k stolu cudzej svadby (FK to sama nestráži).
 */
async function assertOwnTables(weddingId: number, tableIds: (number | null)[]) {
  const ids = [...new Set(tableIds.filter((id): id is number => id != null))];
  if (ids.length === 0) return;
  const rows = await db
    .select({ id: seatingTables.id })
    .from(seatingTables)
    .where(and(eq(seatingTables.weddingId, weddingId), inArray(seatingTables.id, ids)));
  if (rows.length !== ids.length) throw new Error("Stôl neexistuje.");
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
  couple: SeatingCoupleMember[];
}> {
  const weddingId = await requireAdmin();
  const [tables, guestRows, couple] = await Promise.all([
    db
      .select()
      .from(seatingTables)
      .where(eq(seatingTables.weddingId, weddingId))
      .orderBy(asc(seatingTables.orderIndex), asc(seatingTables.id)),
    db
      .select()
      .from(guests)
      .where(eq(guests.weddingId, weddingId))
      .orderBy(asc(guests.seatingOrderIndex), asc(guests.id)),
    db
      .select()
      .from(seatingCouple)
      .where(eq(seatingCouple.weddingId, weddingId))
      .orderBy(asc(seatingCouple.role)),
  ]);
  return { tables, guests: guestRows, couple };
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
  const weddingId = await requireAdmin();
  const name = input.name.trim().slice(0, 100);
  if (!name) throw new Error("Názov stola je povinný.");

  const shaped = normalizeShape(input);

  const [{ maxOrder }] = await db
    .select({
      maxOrder: sql<number>`COALESCE(MAX(${seatingTables.orderIndex}), -1)`,
    })
    .from(seatingTables)
    .where(eq(seatingTables.weddingId, weddingId));

  const [inserted] = await db
    .insert(seatingTables)
    .values({
      weddingId,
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
  const weddingId = await requireAdmin();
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
      .where(and(eq(seatingTables.weddingId, weddingId), eq(seatingTables.id, id)));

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
    .where(and(eq(seatingTables.weddingId, weddingId), eq(seatingTables.id, id)))
    .returning();
  if (!updated) throw new Error("Stôl neexistuje.");

  // Ak sa zmenšila kapacita, hostia s `seatingOrderIndex >= nová kapacita`
  // sedia na mieste, ktoré už neexistuje. Najprv ich presadíme na voľné
  // miesta v rámci stola; do poolu „Nezasadení" idú iba tí, pre ktorých
  // miesto nezostalo (viď `reseatAfterCapacityChange`).
  if (values.capacity !== undefined) {
    const [tableGuests, tableCouple] = await Promise.all([
      db
        .select({ id: guests.id, seatingOrderIndex: guests.seatingOrderIndex })
        .from(guests)
        .where(and(eq(guests.weddingId, weddingId), eq(guests.seatingTableId, id))),
      db
        .select({
          role: seatingCouple.role,
          seatingOrderIndex: seatingCouple.seatingOrderIndex,
        })
        .from(seatingCouple)
        .where(and(eq(seatingCouple.weddingId, weddingId), eq(seatingCouple.seatingTableId, id))),
    ]);
    const occupants = [
      ...tableGuests,
      ...tableCouple.map((c) => ({
        id: coupleIdFromRole(c.role),
        seatingOrderIndex: c.seatingOrderIndex,
      })),
    ];
    await reorderSeating(
      reseatAfterCapacityChange(id, occupants, values.capacity),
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
  const weddingId = await requireAdmin();
  await db
    .delete(seatingTables)
    .where(and(eq(seatingTables.weddingId, weddingId), eq(seatingTables.id, id)));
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
  const weddingId = await requireAdmin();
  await assertOwnTables(weddingId, [tableId]);
  await db
    .update(guests)
    .set({ seatingTableId: tableId, editedAt: new Date() })
    .where(and(eq(guests.weddingId, weddingId), eq(guests.id, guestId)));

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
  allUpdates: Array<{
    guestId: number;
    seatingTableId: number | null;
    seatingOrderIndex: number;
  }>,
): Promise<void> {
  const weddingId = await requireAdmin();
  if (allUpdates.length === 0) return;
  await assertOwnTables(weddingId, allUpdates.map((u) => u.seatingTableId));

  // Ženích / nevesta (záporné ID, viď app/seating/couple.ts) idú do
  // vlastnej tabuľky — sú najviac dvaja, stačia samostatné UPDATE-y.
  const coupleUpdates = allUpdates.filter((u) => isCoupleId(u.guestId));
  const updates = allUpdates.filter((u) => !isCoupleId(u.guestId));
  await Promise.all(
    coupleUpdates.map((u) => {
      const role = coupleRoleFromId(u.guestId);
      if (!role) throw new Error("Neznáma rola v zasadení.");
      return db
        .update(seatingCouple)
        .set({
          seatingTableId: u.seatingTableId,
          seatingOrderIndex: u.seatingOrderIndex,
        })
        .where(and(eq(seatingCouple.weddingId, weddingId), eq(seatingCouple.role, role)));
    }),
  );

  if (updates.length === 0) {
    revalidatePath("/seating");
    return;
  }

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
    .where(and(eq(guests.weddingId, weddingId), inArray(guests.id, ids)));

  revalidatePath("/seating");
  revalidatePath("/guests");
}

/**
 * Bulk reorder stolov (drag & drop v mriežke).
 * Rovnaký atomický `UPDATE ... CASE ... END` trik ako pri `reorderGuests`
 * — na Neon HTTP driveri nemáme transakcie.
 */
export async function reorderSeatingTables(orderedIds: number[]): Promise<void> {
  const weddingId = await requireAdmin();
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
    .where(and(eq(seatingTables.weddingId, weddingId), inArray(seatingTables.id, orderedIds)));

  revalidatePath("/seating");
}

/**
 * Dáta pre /seating/mapa — stoly (vrátane pozície na mape) + pôdorys sály.
 */
export async function getSeatingMapData(): Promise<{
  tables: SeatingTable[];
  room: [number, number][];
}> {
  const weddingId = await requireAdmin();
  const [tables, [room]] = await Promise.all([
    db
      .select()
      .from(seatingTables)
      .where(eq(seatingTables.weddingId, weddingId))
      .orderBy(asc(seatingTables.orderIndex), asc(seatingTables.id)),
    db.select().from(seatingRoom).where(eq(seatingRoom.weddingId, weddingId)),
  ]);
  return { tables, room: room?.points ?? DEFAULT_ROOM };
}

/** 20 × 12 m — rovnaký default ako v migrácii 0013. */
const DEFAULT_ROOM: [number, number][] = [
  [0, 0],
  [2000, 0],
  [2000, 1200],
  [0, 1200],
];

/** Rozumný rozsah súradníc v cm (±1 km) — ochrana pred nezmyslami. */
const MAP_LIMIT_CM = 100_000;

function mapCoord(n: number): number {
  if (!Number.isFinite(n)) throw new Error("Neplatná súradnica.");
  return Math.round(Math.max(-MAP_LIMIT_CM, Math.min(MAP_LIMIT_CM, n)));
}

/**
 * Uloží pozíciu (stred, cm) a otočenie (°) stola na mape sály.
 */
export async function updateSeatingTableMap(
  id: number,
  placement: { mapX: number; mapY: number; mapRotation: number },
): Promise<void> {
  const weddingId = await requireAdmin();
  const rotation = Number.isFinite(placement.mapRotation)
    ? ((placement.mapRotation % 360) + 360) % 360
    : 0;
  await db
    .update(seatingTables)
    .set({
      mapX: mapCoord(placement.mapX),
      mapY: mapCoord(placement.mapY),
      mapRotation: Math.round(rotation * 10) / 10,
    })
    .where(and(eq(seatingTables.weddingId, weddingId), eq(seatingTables.id, id)));
  revalidatePath("/seating/mapa");
}

/** Rozsah ručne zadaných rozmerov stola v cm. */
const TABLE_SIZE_MIN_CM = 20;
const TABLE_SIZE_MAX_CM = 5_000;

function tableSize(n: number | null): number | null {
  if (n == null) return null;
  if (!Number.isFinite(n)) throw new Error("Neplatný rozmer stola.");
  return Math.round(Math.max(TABLE_SIZE_MIN_CM, Math.min(TABLE_SIZE_MAX_CM, n)));
}

/**
 * Uloží presné rozmery stola na mape (cm). NULL = automaticky podľa
 * počtu miest. Pri okrúhlom stole je `mapWidth` priemer.
 */
export async function updateSeatingTableSize(
  id: number,
  size: { mapWidth: number | null; mapHeight: number | null },
): Promise<void> {
  const weddingId = await requireAdmin();
  await db
    .update(seatingTables)
    .set({ mapWidth: tableSize(size.mapWidth), mapHeight: tableSize(size.mapHeight) })
    .where(and(eq(seatingTables.weddingId, weddingId), eq(seatingTables.id, id)));
  revalidatePath("/seating/mapa");
}

/**
 * Uloží pôdorys sály (mnohouholník v cm, 3–100 bodov).
 */
export async function saveSeatingRoom(
  points: [number, number][],
): Promise<void> {
  const weddingId = await requireAdmin();
  if (!Array.isArray(points) || points.length < 3 || points.length > 100) {
    throw new Error("Miestnosť musí mať 3 až 100 rohov.");
  }
  const clean = points.map(
    ([x, y]) => [mapCoord(x), mapCoord(y)] as [number, number],
  );
  await db
    .insert(seatingRoom)
    .values({ weddingId, points: clean })
    .onConflictDoUpdate({ target: seatingRoom.weddingId, set: { points: clean } });
  revalidatePath("/seating/mapa");
}
