import type { Invitation } from "@/db/schema";

/**
 * Zjednotený formát labelu pozvánky pre všetky admin UI:
 *   • ak má pozvánka meno → „Novákovci (novakovci)"
 *   • ak nemá meno       → „(novakovci)"
 *
 * Vždy obsahuje kód v zátvorke — aby admin videl technický identifikátor,
 * ktorý sa používa v URL RSVP potvrdenia (napr. /confirmation?code=novakovci).
 */
export function formatInvitationLabel(inv: Invitation): string {
  const name = inv.name.trim();
  if (name) return `${name} (${inv.inviteCode})`;
  return `(${inv.inviteCode})`;
}

/**
 * Rovnaké zobrazenie, ale keď máme iba `code` (napr. guest.invitationId) a
 * musíme dohľadať meno v zozname pozvánok. Ak sa kód v zozname nenájde,
 * vrátime prefix „⚠" a samotný kód — vizuálna nápoveda, že guest odkazuje
 * na neexistujúcu pozvánku (orphan) a treba to opraviť v /invitations.
 */
export function formatInvitationLabelByCode(
  code: string,
  invitations: Pick<Invitation, "inviteCode" | "name">[],
): string {
  const found = invitations.find((i) => i.inviteCode === code);
  if (found) {
    const name = found.name.trim();
    if (name) return `${name} (${found.inviteCode})`;
    return `(${found.inviteCode})`;
  }
  return `⚠ ${code || "(bez pozvánky)"}`;
}
