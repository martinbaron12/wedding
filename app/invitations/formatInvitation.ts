import type { Invitation } from "@/db/schema";

/**
 * Krátky label pozvánky pre `/guests` UI:
 *   • ak má pozvánka meno → „Novákovci"
 *   • ak nemá meno       → samotný kód, napr. „novakovci"
 *
 * Kód sa zámerne NEZOBRAZUJE v zátvorke — admin na /guests pracuje
 * primárne s ľudskými menami. Ak potrebuje vidieť aj kód, otvorí
 * dedikovanú /invitations stránku, kde je kód zobrazený ako mono chip.
 */
export function formatInvitationLabel(inv: Invitation): string {
  const name = inv.name.trim();
  return name || inv.inviteCode;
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
    return name || found.inviteCode;
  }
  return `⚠ ${code || "(bez pozvánky)"}`;
}
