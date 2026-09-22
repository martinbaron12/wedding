"use server";

import { asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import {
  guests,
  type AccommodationStatus,
  type AttendanceStatus,
  type Guest,
} from "@/db/schema";

/**
 * Načíta všetkých hostí zoradených podľa id.
 */
export async function getGuests(): Promise<Guest[]> {
  return db.select().from(guests).orderBy(asc(guests.id));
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
};

/**
 * Server Action na update jedného hosťa.
 * Automaticky nastaví `editedAt` na aktuálny čas.
 */
export async function updateGuest(id: number, input: UpdateGuestInput) {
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
      editedAt: new Date(),
    })
    .where(eq(guests.id, id))
    .returning();

  // Prinúť /guests aby sa znovu vyrenderoval s čerstvými dátami
  revalidatePath("/guests");

  return updated;
}
