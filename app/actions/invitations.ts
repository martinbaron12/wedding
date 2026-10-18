"use server";

import { and, asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/app/lib/auth";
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

  const [inserted] = await db
    .insert(invitations)
    .values({ weddingId, inviteCode, name })
    .returning();

  revalidatePath("/invitations");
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
