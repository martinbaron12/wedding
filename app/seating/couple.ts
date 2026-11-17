import type { CoupleRole, Guest, SeatingCoupleMember } from "@/db/schema";

/**
 * Ženích a nevesta žijú v `seating_couple`, nie v `guests`. Aby celý
 * drag & drop v /seating (miesta, swap, overflow, pool) fungoval bez
 * zdvojenia logiky, na klientovi ich prevlečieme za „pseudo-hostí"
 * so zápornými ID. Záporné ID nikdy nekoliduje so `serial` ID hostí.
 *
 * Server (`reorderSeating`) podľa znamienka ID rozhodne, do ktorej
 * tabuľky update patrí.
 */
const COUPLE_IDS: Record<CoupleRole, number> = { bride: -1, groom: -2 };

export function isCoupleId(id: number): boolean {
  return id < 0;
}

export function coupleRoleFromId(id: number): CoupleRole | null {
  if (id === COUPLE_IDS.bride) return "bride";
  if (id === COUPLE_IDS.groom) return "groom";
  return null;
}

export function coupleIdFromRole(role: CoupleRole): number {
  return COUPLE_IDS[role];
}

export function coupleToGuest(m: SeatingCoupleMember): Guest {
  return {
    id: COUPLE_IDS[m.role],
    weddingId: m.weddingId,
    invitationId: "",
    name: m.name,
    attendance: "yes",
    accommodation: null,
    intolerances: [],
    dietNote: "",
    song: "",
    message: "",
    customAnswers: {},
    submitted: false,
    submittedAt: null,
    editedAt: null,
    category: null,
    categoryId: null,
    categoryIds: [],
    orderIndex: 0,
    isChild: false,
    seatingTableId: m.seatingTableId,
    seatingOrderIndex: m.seatingOrderIndex,
  };
}
