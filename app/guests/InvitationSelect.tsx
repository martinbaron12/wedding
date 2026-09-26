"use client";

import type { Invitation } from "@/db/schema";

import { formatInvitationLabel } from "@/app/invitations/formatInvitation";

/**
 * Znovupoužiteľný `<select>` s pozvánkami — spoločný pre `GuestRow`,
 * `GuestDetailModal`, `AddGuestModal` a `GuestsFilterBar`.
 *
 * Zobrazuje pozvánky vo formáte „Meno rodiny (kód)". Ak aktuálny `value`
 * (kód) nezodpovedá žiadnej pozvánke, prilepíme ho hore ako extra option
 * s ⚠ prefixom — user vidí, že guest je „orphan" a môže hneď zvoliť
 * platnú pozvánku bez toho, aby prázdny select preložil hodnotu do
 * neurčeného stavu.
 */
export default function InvitationSelect({
  value,
  onChange,
  invitations,
  disabled = false,
  allowEmpty = false,
  emptyLabel = "— žiadna —",
  className = "",
  id,
  ariaLabel,
}: {
  /** Aktuálny inviteCode (môže byť aj neexistujúci). */
  value: string;
  onChange: (nextCode: string) => void;
  invitations: Invitation[];
  disabled?: boolean;
  /** Ak true, prvá option je „bez pozvánky" (empty string). */
  allowEmpty?: boolean;
  emptyLabel?: string;
  className?: string;
  id?: string;
  ariaLabel?: string;
}) {
  const knownCodes = new Set(invitations.map((i) => i.inviteCode));
  const isOrphan = value !== "" && !knownCodes.has(value);

  return (
    <select
      id={id}
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className={className}
    >
      {allowEmpty && <option value="">{emptyLabel}</option>}

      {/* Orphan (aktuálna hodnota bez zhody) — držíme ju vo výbere, inak by
          <select> automaticky preskočil na prvý option a stratili by sme
          referenciu na pôvodný guest.invitationId. */}
      {isOrphan && (
        <option value={value}>{`⚠ neznámy: ${value || "(prázdne)"}`}</option>
      )}

      {invitations.map((inv) => (
        <option key={inv.id} value={inv.inviteCode}>
          {formatInvitationLabel(inv)}
        </option>
      ))}
    </select>
  );
}
