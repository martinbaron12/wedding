"use server";

import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/app/lib/auth";
import { ownCategoryId } from "@/app/lib/guest-categories-server";
import { db } from "@/db";
import {
  guests,
  type AccommodationStatus,
  type AttendanceStatus,
  type Guest,
} from "@/db/schema";

/**
 * Načíta všetkých hostí zoradených podľa `orderIndex`
 * (drag & drop v admin tabuľke), pri rovnakom orderIndex podľa `id`.
 */
export async function getGuests(): Promise<Guest[]> {
  const weddingId = await requireAdmin();
  return db
    .select()
    .from(guests)
    .where(eq(guests.weddingId, weddingId))
    .orderBy(asc(guests.orderIndex), asc(guests.id));
}

/**
 * Payload z klientského formulára. String[] pre intolerances,
 * ISO string pre timestampy (alebo null).
 */
export type UpdateGuestInput = {
  invitationId: string;
  name: string;
  attendance: AttendanceStatus;
  accommodation: AccommodationStatus | null;
  intolerances: string[];
  dietNote: string;
  song: string;
  message: string;
  submitted: boolean;
  submittedAt: string | null; // ISO 8601 alebo null
  categoryId: number | null;
  isChild: boolean; // admin flag – hosť je dieťa
};

/**
 * Server Action na update jedného hosťa.
 * Automaticky nastaví `editedAt` na aktuálny čas.
 *
 * POZN: „pozvánka doručená" je od migrácie 0008 vlastnosťou `invitations`
 * (jedna pozvánka = jedno doručenie), nie hosťa. Toggling robíš cez
 * `setInvitationSent()` v app/actions/invitations.ts.
 */
export async function updateGuest(id: number, input: UpdateGuestInput) {
  const weddingId = await requireAdmin();
  const [updated] = await db
    .update(guests)
    .set({
      invitationId: input.invitationId,
      name: input.name,
      attendance: input.attendance,
      accommodation: input.accommodation,
      intolerances: input.intolerances,
      dietNote: input.dietNote,
      song: input.song,
      message: input.message,
      submitted: input.submitted,
      submittedAt: input.submittedAt ? new Date(input.submittedAt) : null,
      categoryId: await ownCategoryId(weddingId, input.categoryId),
      isChild: input.isChild,
      editedAt: new Date(),
    })
    .where(and(eq(guests.weddingId, weddingId), eq(guests.id, id)))
    .returning();

  revalidatePath("/guests");
  revalidatePath("/invitations");
  return updated;
}

/**
 * Bulk reorder — dostane pole ID hostí v novom poradí a nastaví
 * im `orderIndex` (0..N-1) v jednom SQL UPDATE cez CASE.
 *
 * Prečo cez raw SQL: sme na Neon HTTP driveri, ktorý nepodporuje
 * transakcie (`db.transaction(...)`), takže sériové N updateov
 * by nebolo atomické. Jeden `UPDATE ... CASE ... END` je atomický
 * a zároveň rýchly.
 */
export async function reorderGuests(orderedIds: number[]) {
  const weddingId = await requireAdmin();
  if (orderedIds.length === 0) return;

  const cases = sql.join(
    orderedIds.map(
      (id, idx) => sql`WHEN ${guests.id} = ${id} THEN ${idx}`,
    ),
    sql` `,
  );

  await db
    .update(guests)
    .set({
      orderIndex: sql`CASE ${cases} ELSE ${guests.orderIndex} END`,
    })
    .where(and(eq(guests.weddingId, weddingId), inArray(guests.id, orderedIds)));

  revalidatePath("/guests");
}

/**
 * Rýchly single-field update kategórie — používaný z dropdownu v riadku.
 */
export async function updateGuestCategory(
  id: number,
  categoryId: number | null,
) {
  const weddingId = await requireAdmin();
  await db
    .update(guests)
    .set({ categoryId: await ownCategoryId(weddingId, categoryId), editedAt: new Date() })
    .where(and(eq(guests.weddingId, weddingId), eq(guests.id, id)));

  revalidatePath("/guests");
}

/**
 * Rýchly single-field update mena — inline edit v riadku.
 */
export async function updateGuestName(id: number, name: string) {
  const weddingId = await requireAdmin();
  await db
    .update(guests)
    .set({ name, editedAt: new Date() })
    .where(and(eq(guests.weddingId, weddingId), eq(guests.id, id)));

  revalidatePath("/guests");
}

/**
 * Rýchly single-field update invitationId — inline edit v riadku.
 */
export async function updateGuestInvitationId(id: number, invitationId: string) {
  const weddingId = await requireAdmin();
  await db
    .update(guests)
    .set({ invitationId, editedAt: new Date() })
    .where(and(eq(guests.weddingId, weddingId), eq(guests.id, id)));

  revalidatePath("/guests");
}

/**
 * Rýchly single-field toggle admin flagu „dieťa" — používaný priamo z riadku.
 */
export async function updateGuestIsChild(id: number, isChild: boolean) {
  const weddingId = await requireAdmin();
  await db
    .update(guests)
    .set({ isChild, editedAt: new Date() })
    .where(and(eq(guests.weddingId, weddingId), eq(guests.id, id)));

  revalidatePath("/guests");
}

/**
 * Vymaže hosťa z DB (permanentne — nie soft delete).
 */
export async function deleteGuest(id: number) {
  const weddingId = await requireAdmin();
  await db.delete(guests).where(and(eq(guests.weddingId, weddingId), eq(guests.id, id)));
  revalidatePath("/guests");
}

/**
 * Admin reset RSVP: vymaže odpovede hosťa a vráti ho do stavu „čaká na
 * odpoveď", aby mohol formulár na /confirmation vyplniť nanovo.
 */
export async function resetGuestRsvp(id: number) {
  const weddingId = await requireAdmin();
  await db
    .update(guests)
    .set({
      attendance: "pending",
      accommodation: null,
      intolerances: [],
      dietNote: "",
      song: "",
      message: "",
      customAnswers: {},
      submitted: false,
      submittedAt: null,
      editedAt: new Date(),
    })
    .where(and(eq(guests.weddingId, weddingId), eq(guests.id, id)));

  revalidatePath("/guests");
  revalidatePath("/invitations");
}

export type CreateGuestInput = {
  name: string;
  invitationId: string;
  categoryId: number | null;
};

/**
 * Vytvorí nového hosťa. `orderIndex` sa nastaví na max+1 (nový hosť
 * pristane na koniec zoznamu). Ostatné polia dostanú DB defaulty.
 */
export async function createGuest(input: CreateGuestInput) {
  const weddingId = await requireAdmin();
  const [{ maxOrder }] = await db
    .select({
      maxOrder: sql<number>`COALESCE(MAX(${guests.orderIndex}), -1)`,
    })
    .from(guests)
    .where(eq(guests.weddingId, weddingId));

  const [inserted] = await db
    .insert(guests)
    .values({
      weddingId,
      name: input.name,
      invitationId: input.invitationId,
      categoryId: await ownCategoryId(weddingId, input.categoryId),
      orderIndex: Number(maxOrder) + 1,
    })
    .returning();

  revalidatePath("/guests");
  return inserted;
}
