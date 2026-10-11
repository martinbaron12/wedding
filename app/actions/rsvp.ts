"use server";

import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import {
  guests,
  invitations,
  type AccommodationStatus,
  type AttendanceStatus,
} from "@/db/schema";

/**
 * Verejné RSVP (/confirmation). Hosť zadá kód z pozvánky a vyplní
 * odpovede za ľudí, ktorí sú na tej pozvánke (guests.invitationId ===
 * invitations.inviteCode). Kód je jediná „autentifikácia" — každá
 * akcia ho preto overuje znova a mení iba hostí z danej pozvánky.
 */

export type RsvpGuest = {
  id: number;
  name: string;
  attendance: AttendanceStatus;
  accommodation: AccommodationStatus | null;
  intolerances: string[];
  dietNote: string;
  song: string;
  message: string;
  submitted: boolean;
};

export type RsvpInvitation = {
  inviteCode: string;
  name: string;
  guests: RsvpGuest[];
};

export type RsvpResponse = {
  guestId: number;
  attendance: Exclude<AttendanceStatus, "pending">;
  accommodation: AccommodationStatus | null;
  intolerances: string[];
  dietNote: string;
  song: string;
  message: string;
};

const ATTENDANCE: readonly string[] = ["yes", "no", "unsure"];
const ACCOMMODATION: readonly string[] = ["yes", "no", "unsure"];
const TEXT_LIMIT = 1000;

/** Pozvánka podľa kódu (bez ohľadu na veľkosť písmen a medzery okolo). */
async function findInvitation(code: string) {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  const [inv] = await db
    .select()
    .from(invitations)
    .where(sql`upper(${invitations.inviteCode}) = ${normalized}`)
    .limit(1);
  return inv ?? null;
}

/**
 * Overí kód a vráti pozvánku s hosťami (aj ich doterajšie odpovede,
 * aby sa dali upraviť). `null` = kód neexistuje.
 */
export async function getRsvpInvitation(code: string): Promise<RsvpInvitation | null> {
  const inv = await findInvitation(code);
  if (!inv) return null;

  const rows = await db
    .select()
    .from(guests)
    .where(eq(guests.invitationId, inv.inviteCode))
    .orderBy(asc(guests.orderIndex), asc(guests.id));

  return {
    inviteCode: inv.inviteCode,
    name: inv.name,
    guests: rows.map((g) => ({
      id: g.id,
      name: g.name,
      attendance: g.attendance,
      accommodation: g.accommodation,
      intolerances: g.intolerances,
      dietNote: g.dietNote,
      song: g.song,
      message: g.message,
      submitted: g.submitted,
    })),
  };
}

function text(v: unknown): string {
  return typeof v === "string" ? v.trim().slice(0, TEXT_LIMIT) : "";
}

/**
 * Uloží odpovede za vybraných hostí z pozvánky. Hosť, ktorý na
 * pozvánke nie je, sa odmietne (celé odoslanie zlyhá, nič sa neuloží).
 * `submittedAt` ostáva z prvého potvrdenia, opakované odoslanie mení
 * iba `editedAt`.
 */
export async function submitRsvp(code: string, responses: RsvpResponse[]): Promise<void> {
  const inv = await findInvitation(code);
  if (!inv) throw new Error("Kód nie je správny. Skontrolujte ho prosím na pozvánke.");
  if (!Array.isArray(responses) || responses.length === 0) {
    throw new Error("Vyberte prosím aspoň jednu osobu.");
  }

  const ids = responses.map((r) => r.guestId);
  if (new Set(ids).size !== ids.length) throw new Error("Neplatné odpovede.");
  const allowed = await db
    .select({ id: guests.id })
    .from(guests)
    .where(and(eq(guests.invitationId, inv.inviteCode), inArray(guests.id, ids)));
  if (allowed.length !== ids.length) {
    throw new Error("Niektorá osoba nepatrí k tejto pozvánke. Obnovte prosím stránku.");
  }

  const clean = responses.map((r) => {
    if (!ATTENDANCE.includes(r.attendance)) throw new Error("Vyberte prosím účasť.");
    if (r.accommodation != null && !ACCOMMODATION.includes(r.accommodation)) {
      throw new Error("Neplatná odpoveď k ubytovaniu.");
    }
    return {
      id: r.guestId,
      attendance: r.attendance,
      accommodation: r.accommodation,
      intolerances: Array.isArray(r.intolerances)
        ? [...new Set(r.intolerances.map(text).filter(Boolean))].slice(0, 20)
        : [],
      dietNote: text(r.dietNote),
      song: text(r.song),
      message: text(r.message),
    };
  });

  const now = new Date();
  // neon-http nemá transakcie — hostí je na pozvánke pár, stačia
  // samostatné UPDATEy.
  await Promise.all(
    clean.map(({ id, ...values }) =>
      db
        .update(guests)
        .set({
          ...values,
          submitted: true,
          submittedAt: sql`coalesce(${guests.submittedAt}, ${now.toISOString()}::timestamptz)`,
          editedAt: now,
        })
        .where(and(eq(guests.id, id), eq(guests.invitationId, inv.inviteCode))),
    ),
  );

  revalidatePath("/guests");
  revalidatePath("/invitations");
}
