"use server";

import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { requireAdmin } from "@/app/lib/auth";
import { isIsoDate } from "@/app/lib/checklist";
import { isDelivery, isTime, type DeliveryKey } from "@/app/lib/visits";
import { db } from "@/db";
import {
  guests,
  invitations,
  type Guest,
  type Invitation,
} from "@/db/schema";

/**
 * View model jednej pozvánky pre admin zoznam — čistý DB riadok + pole
 * hostí, ktorí sú na túto pozvánku pripojení (matching cez
 * guests.invitationId === invitations.inviteCode).
 *
 * Guestov ukladáme dovnútra na servri v jednom prechode (namiesto N+1
 * volaní z klienta), lebo aj tak vždy zobrazujeme celý zoznam naraz.
 */
export type InvitationWithGuests = Invitation & {
  guests: Guest[];
};

/**
 * Lightweight varianta — vráti iba samotné pozvánky, bez join-u na hostí.
 * Určená pre miesta, ktoré potrebujú dropdown/select zoznam (napr.
 * `AddGuestModal`, `GuestRow` inline select) — tam by načítanie všetkých
 * hostí bolo zbytočná záťaž.
 */
export async function getInvitations(): Promise<Invitation[]> {
  const weddingId = await requireAdmin();
  return db
    .select()
    .from(invitations)
    .where(eq(invitations.weddingId, weddingId))
    .orderBy(asc(invitations.id));
}

/**
 * Vráti všetky pozvánky (v poradí podľa `id` — teda ako sa pridávali)
 * spolu s ich hostmi, plus samostatný zoznam „orphan" hostí, ktorých
 * `invitationId` neexistuje v tabuľke `invitations`.
 *
 * Prečo dva SELECTy a merge v JS namiesto JOIN + JSON_AGG:
 *  - jednoduchšie čítanie / debug
 *  - drizzle na neon-http nemá pekné typované JSON agregácie
 *  - dátový objem je malý (desiatky pozvánok, stovky hostí) → zanedbateľný náklad
 */
export async function getInvitationsWithGuests(): Promise<{
  invitations: InvitationWithGuests[];
  orphanGuests: Guest[];
}> {
  const weddingId = await requireAdmin();
  const [invRows, guestRows] = await Promise.all([
    db
      .select()
      .from(invitations)
      .where(eq(invitations.weddingId, weddingId))
      .orderBy(asc(invitations.id)),
    db
      .select()
      .from(guests)
      .where(eq(guests.weddingId, weddingId))
      .orderBy(asc(guests.orderIndex), asc(guests.id)),
  ]);

  // Skupinovanie: pre O(1) lookup použijeme Map<inviteCode, Guest[]>
  const byCode = new Map<string, Guest[]>();
  for (const g of guestRows) {
    const arr = byCode.get(g.invitationId);
    if (arr) arr.push(g);
    else byCode.set(g.invitationId, [g]);
  }

  const knownCodes = new Set(invRows.map((i) => i.inviteCode));

  const invitationsWithGuests: InvitationWithGuests[] = invRows.map((inv) => ({
    ...inv,
    guests: byCode.get(inv.inviteCode) ?? [],
  }));

  // Orphan = guest s invitationId, ktorý nie je v `invitations` tabuľke.
  // Napr. seedovacie "0", "-1", alebo pozvánka, ktorú admin zmazal skôr,
  // než presunul hostí. Zobrazíme ich v UI ako varovanie.
  const orphanGuests: Guest[] = guestRows.filter(
    (g) => !knownCodes.has(g.invitationId),
  );

  return { invitations: invitationsWithGuests, orphanGuests };
}

/** Payload na vytvorenie pozvánky. `name` je voliteľné (default ""). */
export type CreateInvitationInput = {
  inviteCode: string;
  name?: string;
  /** Existujúci hostia, ktorí sa presunú na novú pozvánku. */
  guestIds?: number[];
  /** Mená nových hostí, ktorí sa rovno vytvoria na tejto pozvánke. */
  newGuests?: string[];
  /** Spôsob doručenia (voliteľné). */
  delivery?: DeliveryKey;
  /** Poznámka k pozvánke (voliteľné). */
  note?: string;
  address?: string;
  city?: string;
  phone?: string;
};

/**
 * Vytvorí novú pozvánku. `inviteCode` musí byť unikátny (DB constraint) —
 * ak by kolidoval, drizzle vyhodí chybu, ktorú klient chytí a zobrazí.
 */
export async function createInvitation(
  input: CreateInvitationInput,
): Promise<Invitation> {
  const weddingId = await requireAdmin();
  const inviteCode = input.inviteCode.trim().slice(0, 32);
  const name = (input.name ?? "").trim().slice(0, 255);

  if (!inviteCode) {
    throw new Error("Kód pozvánky je povinný.");
  }

  // Explicitná kontrola duplikátu — dáva lepšie UX ako čakať na DB
  // unique-violation error (ktorý je cryptic).
  const existing = await db
    .select({ id: invitations.id })
    .from(invitations)
    .where(and(eq(invitations.weddingId, weddingId), eq(invitations.inviteCode, inviteCode)))
    .limit(1);

  if (existing.length > 0) {
    throw new Error(`Pozvánka s kódom „${inviteCode}" už existuje.`);
  }

  const delivery = isDelivery(input.delivery) ? input.delivery : "";
  const guestIds = [...new Set((input.guestIds ?? []).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 200);
  const newGuests = (input.newGuests ?? []).map((n) => n.trim().slice(0, 255)).filter(Boolean).slice(0, 50);

  const [inserted] = await db
    .insert(invitations)
    .values({
      weddingId,
      inviteCode,
      name,
      delivery,
      visitNote: (input.note ?? "").trim().slice(0, 2000),
      address: (input.address ?? "").trim().slice(0, 300),
      city: (input.city ?? "").trim().slice(0, 120),
      phone: (input.phone ?? "").trim().slice(0, 40),
    })
    .returning();

  // Poloha na mapu — dohľadá sa na pozadí (Nominatim býva pomalší),
  // admin ju môže neskôr upraviť v detaile.
  const geoQuery = [inserted.address, inserted.city].filter(Boolean).join(", ");
  if (geoQuery.length >= 3) {
    after(async () => {
      const [hit] = await nominatim(geoQuery);
      if (!hit) return;
      await db
        .update(invitations)
        .set({ lat: hit.lat, lng: hit.lng, city: inserted.city || hit.city.slice(0, 120) })
        .where(and(eq(invitations.weddingId, weddingId), eq(invitations.id, inserted.id)));
    });
  }

  if (guestIds.length > 0) {
    await db
      .update(guests)
      .set({ invitationId: inviteCode, editedAt: new Date() })
      .where(and(eq(guests.weddingId, weddingId), inArray(guests.id, guestIds)));
  }
  if (newGuests.length > 0) {
    const [{ maxOrder }] = await db
      .select({ maxOrder: sql<number>`COALESCE(MAX(${guests.orderIndex}), -1)` })
      .from(guests)
      .where(eq(guests.weddingId, weddingId));
    await db.insert(guests).values(
      newGuests.map((n, i) => ({ weddingId, name: n, invitationId: inviteCode, orderIndex: Number(maxOrder) + 1 + i })),
    );
  }

  revalidatePath("/invitations");
  revalidatePath("/invitations/navstevy");
  revalidatePath("/guests");
  return inserted;
}

/**
 * Inline update jedného alebo oboch polí pozvánky (kód / meno).
 *
 * Ak sa mení `inviteCode`, treba zároveň premigrovať `guests.invitationId`
 * na novú hodnotu — inak by hostia „osireli". Robíme to atomicky v dvoch
 * UPDATEoch (neon-http nepodporuje transakcie, ale race window je malý
 * a v najhoršom prípade zopár hostí zostane na starom kóde do refreshu).
 */
export async function updateInvitation(
  id: number,
  patch: { inviteCode?: string; name?: string },
): Promise<Invitation> {
  const weddingId = await requireAdmin();
  const values: { inviteCode?: string; name?: string } = {};
  let oldCode: string | null = null;
  let newCode: string | null = null;

  if (patch.inviteCode !== undefined) {
    const trimmed = patch.inviteCode.trim().slice(0, 32);
    if (!trimmed) throw new Error("Kód pozvánky nesmie byť prázdny.");

    // Zisti pôvodný kód (na presun hostí) + skontroluj kolíziu.
    const [current] = await db
      .select()
      .from(invitations)
      .where(and(eq(invitations.weddingId, weddingId), eq(invitations.id, id)))
      .limit(1);
    if (!current) throw new Error("Pozvánka neexistuje.");

    if (current.inviteCode !== trimmed) {
      const collision = await db
        .select({ id: invitations.id })
        .from(invitations)
        .where(and(eq(invitations.weddingId, weddingId), eq(invitations.inviteCode, trimmed)))
        .limit(1);
      if (collision.length > 0) {
        throw new Error(`Kód „${trimmed}" už používa iná pozvánka.`);
      }
      oldCode = current.inviteCode;
      newCode = trimmed;
    }

    values.inviteCode = trimmed;
  }

  if (patch.name !== undefined) {
    values.name = patch.name.trim().slice(0, 255);
  }

  if (Object.keys(values).length === 0) {
    throw new Error("Nič sa nezmenilo.");
  }

  const [updated] = await db
    .update(invitations)
    .set(values)
    .where(and(eq(invitations.weddingId, weddingId), eq(invitations.id, id)))
    .returning();

  // Ak sa menil kód, premigruj hostí na nový kód.
  if (oldCode && newCode) {
    await db
      .update(guests)
      .set({ invitationId: newCode, editedAt: new Date() })
      .where(and(eq(guests.weddingId, weddingId), eq(guests.invitationId, oldCode)));
  }

  revalidatePath("/invitations");
  revalidatePath("/guests");
  return updated;
}

/**
 * Rýchly single-field toggle admin flagu „pozvánka doručená".
 * Používame ho z /invitations, kde DJ klikne na chip na karte.
 */
export async function setInvitationSent(
  id: number,
  sent: boolean,
): Promise<void> {
  const weddingId = await requireAdmin();
  await db
    .update(invitations)
    .set({ invitationSent: sent })
    .where(and(eq(invitations.weddingId, weddingId), eq(invitations.id, id)));

  revalidatePath("/invitations");
  revalidatePath("/guests");
}

/**
 * Zmaže pozvánku. Ak `reassignTo` je zadané a existuje, presunieme
 * všetkých hostí zo starej pozvánky na `reassignTo`. Ak nie je zadané,
 * odmietneme delete, pokiaľ má pozvánka pripojených hostí — nechceme
 * ich nešikovne osireť.
 */
export async function deleteInvitation(
  id: number,
  options?: { reassignToInviteCode?: string | null },
): Promise<void> {
  const weddingId = await requireAdmin();
  const [current] = await db
    .select()
    .from(invitations)
    .where(and(eq(invitations.weddingId, weddingId), eq(invitations.id, id)))
    .limit(1);

  if (!current) return;

  const linkedGuests = await db
    .select({ id: guests.id })
    .from(guests)
    .where(and(eq(guests.weddingId, weddingId), eq(guests.invitationId, current.inviteCode)));

  if (linkedGuests.length > 0) {
    const target = options?.reassignToInviteCode?.trim();
    if (!target) {
      throw new Error(
        `Nedá sa zmazať: pozvánka má ${linkedGuests.length} pripojených hostí. Najskôr ich presuň alebo zvoľ cieľ na presun.`,
      );
    }
    // Over, že target existuje.
    const [targetInv] = await db
      .select({ id: invitations.id })
      .from(invitations)
      .where(and(eq(invitations.weddingId, weddingId), eq(invitations.inviteCode, target)))
      .limit(1);
    if (!targetInv) {
      throw new Error(`Cieľová pozvánka „${target}" neexistuje.`);
    }
    await db
      .update(guests)
      .set({ invitationId: target, editedAt: new Date() })
      .where(and(eq(guests.weddingId, weddingId), eq(guests.invitationId, current.inviteCode)));
  }

  await db.delete(invitations).where(and(eq(invitations.weddingId, weddingId), eq(invitations.id, id)));

  revalidatePath("/invitations");
  revalidatePath("/guests");
}

export type VisitPatch = Partial<{
  delivery: DeliveryKey;
  address: string;
  city: string;
  lat: number | null;
  lng: number | null;
  phone: string;
  visitDate: string | null;
  visitTime: string;
  visitNote: string;
  invitationSent: boolean;
}>;

function cleanCoord(v: unknown, max: number): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  if (!Number.isFinite(n) || Math.abs(n) > max) throw new Error("Neplatná poloha.");
  return n;
}

/** Osobné pozývanie (/invitations/navstevy) — doručenie, adresa, termín návštevy, poznámka. */
export async function updateInvitationVisit(id: number, patch: VisitPatch): Promise<Invitation> {
  const weddingId = await requireAdmin();
  const set: Partial<typeof invitations.$inferInsert> = {};
  if (patch.delivery !== undefined) {
    if (!isDelivery(patch.delivery)) throw new Error("Neznámy spôsob doručenia.");
    set.delivery = patch.delivery;
  }
  if (patch.address !== undefined) set.address = String(patch.address ?? "").trim().slice(0, 300);
  if (patch.city !== undefined) set.city = String(patch.city ?? "").trim().slice(0, 120);
  if (patch.lat !== undefined) set.lat = cleanCoord(patch.lat, 90);
  if (patch.lng !== undefined) set.lng = cleanCoord(patch.lng, 180);
  if (patch.phone !== undefined) set.phone = String(patch.phone ?? "").trim().slice(0, 40);
  if (patch.visitDate !== undefined) {
    if (patch.visitDate !== null && !isIsoDate(patch.visitDate)) throw new Error("Neplatný dátum.");
    set.visitDate = patch.visitDate;
  }
  if (patch.visitTime !== undefined) {
    if (patch.visitTime !== "" && !isTime(patch.visitTime)) throw new Error("Neplatný čas.");
    set.visitTime = patch.visitTime;
  }
  if (patch.visitNote !== undefined) set.visitNote = String(patch.visitNote ?? "").slice(0, 4000);
  if (patch.invitationSent !== undefined) set.invitationSent = Boolean(patch.invitationSent);
  if (!Object.keys(set).length) throw new Error("Nič sa nezmenilo.");

  const [row] = await db
    .update(invitations)
    .set(set)
    .where(and(eq(invitations.weddingId, weddingId), eq(invitations.id, id)))
    .returning();
  if (!row) throw new Error("Pozvánka neexistuje.");
  revalidatePath("/invitations");
  revalidatePath("/invitations/navstevy");
  revalidatePath("/guests");
  return row;
}

export type GeocodeHit = { lat: number; lng: number; label: string; city: string };

/**
 * Vyhľadanie adresy na mape (OpenStreetMap Nominatim). Volá sa iba na
 * kliknutie admina — podmienky Nominatim povoľujú ~1 dotaz za sekundu
 * a vyžadujú identifikáciu aplikácie.
 */
export async function geocodeAddress(query: string): Promise<GeocodeHit[]> {
  await requireAdmin();
  return nominatim(query);
}

async function nominatim(query: string): Promise<GeocodeHit[]> {
  const q = String(query ?? "").trim().slice(0, 300);
  if (q.length < 3) return [];
  const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({
    q,
    format: "jsonv2",
    addressdetails: "1",
    limit: "5",
    countrycodes: "sk,cz,at,hu,pl",
    "accept-language": "sk",
  })}`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Weddingo/1.0 (wedding planner; invitation visits)" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      lat: string;
      lon: string;
      display_name: string;
      address?: Record<string, string>;
    }[];
    return data.map((d) => ({
      lat: Number(d.lat),
      lng: Number(d.lon),
      label: d.display_name,
      city: d.address?.city ?? d.address?.town ?? d.address?.village ?? d.address?.municipality ?? "",
    }));
  } catch {
    return [];
  }
}
