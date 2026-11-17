"use server";

import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { isFieldVisible, type CustomAnswers, type FormField } from "@/app/lib/rsvp-form";
import { getRsvpForm } from "@/app/lib/rsvp-form-server";
import { requireGuestWedding } from "@/app/lib/auth";
import { notifyRsvp } from "@/app/lib/rsvp-notify";
import { db } from "@/db";
import {
  guests,
  invitations,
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
  intolerances: string[];
  dietNote: string;
  song: string;
  message: string;
  /** Hodnoty vlastných otázok podľa ID otázky. */
  customAnswers: Record<string, string | string[]>;
  submitted: boolean;
};

export type RsvpInvitation = {
  inviteCode: string;
  name: string;
  guests: RsvpGuest[];
};

export type RsvpResponse = {
  guestId: number;
  attendance: Extract<AttendanceStatus, "yes" | "no">;
  customAnswers: Record<string, string | string[]>;
  intolerances: string[];
  dietNote: string;
  song: string;
  message: string;
};

const ATTENDANCE: readonly string[] = ["yes", "no"];
const TEXT_LIMIT = 1000;

/**
 * Pozvánka podľa kódu (bez ohľadu na veľkosť písmen a medzery okolo)
 * v svadbe aktuálnej domény — kód inej svadby sem nepasuje.
 */
async function findInvitation(code: string) {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  const { id: weddingId } = await requireGuestWedding();
  const [inv] = await db
    .select()
    .from(invitations)
    .where(
      and(
        eq(invitations.weddingId, weddingId),
        sql`upper(${invitations.inviteCode}) = ${normalized}`,
      ),
    )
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
    .where(and(eq(guests.weddingId, inv.weddingId), eq(guests.invitationId, inv.inviteCode)))
    .orderBy(asc(guests.orderIndex), asc(guests.id));

  return {
    inviteCode: inv.inviteCode,
    name: inv.name,
    guests: rows.map((g) => ({
      id: g.id,
      name: g.name,
      attendance: g.attendance,
      intolerances: g.intolerances,
      dietNote: g.dietNote,
      song: g.song,
      message: g.message,
      customAnswers: Object.fromEntries(
        Object.entries(g.customAnswers ?? {}).map(([id, a]) => [id, a.value]),
      ),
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
    .select({ id: guests.id, submitted: guests.submitted })
    .from(guests)
    .where(
      and(
        eq(guests.weddingId, inv.weddingId),
        eq(guests.invitationId, inv.inviteCode),
        inArray(guests.id, ids),
      ),
    );
  if (allowed.length !== ids.length) {
    throw new Error("Niektorá osoba nepatrí k tejto pozvánke. Obnovte prosím stránku.");
  }

  // Polia podľa aktuálneho nastavenia formulára (/editor/potvrdenie).
  const form = await getRsvpForm(inv.weddingId);
  const field = (kind: FormField["kind"]) => form.fields.find((f) => f.kind === kind)!;

  const clean = responses.map((r) => {
    if (!ATTENDANCE.includes(r.attendance)) throw new Error("Vyberte prosím účasť.");
    const visible = (f: FormField) => isFieldVisible(f, r.attendance);
    // Pole, ktoré hosť nevidel, ostane prázdne.
    const builtin = (kind: FormField["kind"], value: string) => {
      const f = field(kind);
      if (!visible(f)) return "";
      if (f.required && !value) throw new Error(`Vyplňte prosím pole „${f.label}".`);
      return value;
    };

    const intolerancesField = field("intolerances");
    const intolerances =
      visible(intolerancesField) && Array.isArray(r.intolerances)
        ? [...new Set(r.intolerances.map(text).filter(Boolean))].slice(0, 20)
        : [];
    if (visible(intolerancesField) && intolerancesField.required && intolerances.length === 0) {
      throw new Error(`Vyplňte prosím pole „${intolerancesField.label}".`);
    }

    return {
      id: r.guestId,
      attendance: r.attendance,
      intolerances,
      dietNote: builtin("dietNote", text(r.dietNote)),
      song: builtin("song", text(r.song)),
      message: builtin("message", text(r.message)),
      customAnswers: cleanCustomAnswers(form.fields.filter((f) => f.kind === "custom" && visible(f)), r.customAnswers),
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
        .where(
          and(
            eq(guests.weddingId, inv.weddingId),
            eq(guests.id, id),
            eq(guests.invitationId, inv.inviteCode),
          ),
        ),
    ),
  );

  revalidatePath("/guests");
  revalidatePath("/invitations");

  // E-mail organizátorom (po odoslaní odpovede, nezdržuje hosťa).
  const wedding = await requireGuestWedding();
  const isEdit = allowed.some((g) => g.submitted);
  after(() =>
    notifyRsvp(wedding, inv.name, clean, isEdit).catch((err) =>
      console.error("Upozornenie na RSVP zlyhalo", err),
    ),
  );
}

/** Odpovede na vlastné otázky — iba známe otázky a povolené možnosti. */
function cleanCustomAnswers(
  fields: FormField[],
  raw: Record<string, unknown> | undefined,
): CustomAnswers {
  const answers: CustomAnswers = {};
  const input = raw && typeof raw === "object" ? raw : {};
  for (const f of fields) {
    const v = input[f.id];
    let value: string | string[];
    switch (f.input) {
      case "multiselect":
        value = Array.isArray(v) ? [...new Set(v.filter((x): x is string => f.options.includes(x)))] : [];
        break;
      case "select":
        value = typeof v === "string" && f.options.includes(v) ? v : "";
        break;
      case "yesno":
        value = v === "Áno" || v === "Nie" ? v : "";
        break;
      default:
        value = text(v);
    }
    const empty = Array.isArray(value) ? value.length === 0 : !value;
    if (f.required && empty) throw new Error(`Vyplňte prosím pole „${f.label}".`);
    if (!empty) answers[f.id] = { label: f.label, value };
  }
  return answers;
}
