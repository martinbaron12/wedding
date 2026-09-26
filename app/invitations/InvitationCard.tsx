"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  deleteInvitation,
  updateInvitation,
  type InvitationWithGuests,
} from "@/app/actions/invitations";

import GuestMiniRow from "./GuestMiniRow";
import InlineText from "./InlineText";

/**
 * Jedna karta = jedna pozvánka + zoznam jej hostí (rozbaliteľný).
 *
 * Zobrazuje agregované RSVP štatistiky (koľko potvrdilo / odmietlo / nejasné)
 * na prvý pohľad, bez nutnosti rozklikávať detail. Ak má pozvánka meno
 * (napr. „Novákovci"), zobrazí ho ako hlavný nadpis; ak nie, ukáže len kód.
 */
export default function InvitationCard({
  invitation,
  allInvitationCodes,
  highlight,
}: {
  invitation: InvitationWithGuests;
  /** Kódy ostatných pozvánok (na dropdown pri delete → reassign). */
  allInvitationCodes: string[];
  /** Aktuálne query — na jemné zvýraznenie v mene. */
  highlight?: string;
}) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reassignTarget, setReassignTarget] = useState<string>("");
  const [isPending, startTransition] = useTransition();

  const guestsCount = invitation.guests.length;
  const submittedCount = invitation.guests.filter((g) => g.submitted).length;
  const attending = invitation.guests.filter(
    (g) => g.attendance === "yes",
  ).length;
  const declined = invitation.guests.filter(
    (g) => g.attendance === "no",
  ).length;
  const pending = invitation.guests.filter(
    (g) => g.attendance === "pending",
  ).length;
  const unsure = invitation.guests.filter(
    (g) => g.attendance === "unsure",
  ).length;

  function commitUpdate(patch: { inviteCode?: string; name?: string }) {
    setError(null);
    startTransition(async () => {
      try {
        await updateInvitation(invitation.id, patch);
        router.refresh();
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Chyba pri ukladaní.");
        setTimeout(() => setError(null), 5000);
      }
    });
  }

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      try {
        await deleteInvitation(invitation.id, {
          reassignToInviteCode: reassignTarget || null,
        });
        setShowDeleteDialog(false);
        router.refresh();
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Chyba pri mazaní.");
      }
    });
  }

  const hasGuests = guestsCount > 0;

  return (
    <li className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* Hlavička karty */}
      <div className="p-4 sm:p-5 flex flex-wrap items-start gap-4">
        {/* Ľavý blok: kód + meno (oba inline editovateľné) */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] uppercase tracking-widest text-slate-400">
              Kód
            </span>
            <InlineText
              value={invitation.inviteCode}
              onSave={(v) => commitUpdate({ inviteCode: v })}
              placeholder="kód"
              maxLength={32}
              className="font-mono text-sm text-slate-800 bg-slate-100 rounded px-2 py-0.5"
              inputClassName="font-mono text-sm w-40"
              highlight={highlight}
            />
          </div>

          <div className="mt-2 flex items-center gap-2">
            <InlineText
              value={invitation.name}
              onSave={(v) => commitUpdate({ name: v })}
              placeholder="+ pridať meno rodiny/skupiny"
              maxLength={255}
              className="font-serif text-xl sm:text-2xl text-sky-900"
              inputClassName="font-serif text-xl w-full max-w-md"
              emptyClassName="text-slate-400 italic font-serif text-lg"
              highlight={highlight}
            />
          </div>

          {error && (
            <p className="mt-2 text-xs text-rose-600">{error}</p>
          )}
        </div>

        {/* Pravý blok: štatistiky */}
        <div className="flex items-center gap-2 flex-wrap">
          <StatBadge
            emoji="👥"
            value={guestsCount}
            label="hostí"
            tone="slate"
          />
          {hasGuests && (
            <>
              {attending > 0 && (
                <StatBadge
                  emoji="✅"
                  value={attending}
                  label="prídu"
                  tone="emerald"
                />
              )}
              {unsure > 0 && (
                <StatBadge
                  emoji="🤔"
                  value={unsure}
                  label="ešte nevie"
                  tone="amber"
                />
              )}
              {declined > 0 && (
                <StatBadge
                  emoji="❌"
                  value={declined}
                  label="neprídu"
                  tone="rose"
                />
              )}
              {pending > 0 && (
                <StatBadge
                  emoji="⏳"
                  value={pending}
                  label="čaká"
                  tone="slate"
                />
              )}
              <StatBadge
                emoji="📝"
                value={`${submittedCount}/${guestsCount}`}
                label="RSVP odoslané"
                tone={
                  submittedCount === guestsCount ? "emerald" : "slate"
                }
              />
            </>
          )}
        </div>
      </div>

      {/* Panel akcií (expand + delete) */}
      <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-2 border-t border-slate-100 bg-slate-50/60">
        <button
          type="button"
          onClick={() => setExpanded((x) => !x)}
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-sky-700 font-medium"
          aria-expanded={expanded}
        >
          <span
            className={`inline-block transition-transform ${expanded ? "rotate-90" : ""}`}
            aria-hidden="true"
          >
            ▸
          </span>
          {expanded ? "Skryť hostí" : `Zobraziť hostí (${guestsCount})`}
        </button>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setReassignTarget("");
            setShowDeleteDialog(true);
          }}
          disabled={isPending}
          className="text-xs text-slate-500 hover:text-red-600 disabled:opacity-50 px-2 py-1 rounded hover:bg-red-50"
          aria-label={`Zmazať pozvánku ${invitation.inviteCode}`}
        >
          🗑 Zmazať
        </button>
      </div>

      {/* Zoznam hostí — rozbaliteľný */}
      {expanded && (
        <div className="border-t border-slate-100">
          {hasGuests ? (
            <ul className="divide-y divide-slate-100">
              {invitation.guests.map((g) => (
                <GuestMiniRow key={g.id} guest={g} highlight={highlight} />
              ))}
            </ul>
          ) : (
            <p className="text-center text-slate-500 text-sm py-6">
              Na túto pozvánku ešte nikto nie je pripojený.
            </p>
          )}
        </div>
      )}

      {/* Delete confirm dialog */}
      {showDeleteDialog && (
        <DeleteDialog
          invitation={invitation}
          allInvitationCodes={allInvitationCodes}
          reassignTarget={reassignTarget}
          onReassignChange={setReassignTarget}
          onCancel={() => setShowDeleteDialog(false)}
          onConfirm={handleDelete}
          isPending={isPending}
          error={error}
        />
      )}
    </li>
  );
}

function StatBadge({
  emoji,
  value,
  label,
  tone,
}: {
  emoji: string;
  value: number | string;
  label: string;
  tone: "slate" | "emerald" | "amber" | "rose";
}) {
  const toneClasses = {
    slate: "bg-slate-100 border-slate-200 text-slate-700",
    emerald: "bg-emerald-50 border-emerald-200 text-emerald-800",
    amber: "bg-amber-50 border-amber-200 text-amber-800",
    rose: "bg-rose-50 border-rose-200 text-rose-800",
  }[tone];

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border text-xs font-medium ${toneClasses}`}
      title={label}
    >
      <span aria-hidden="true">{emoji}</span>
      <span className="tabular-nums">{value}</span>
      <span className="hidden sm:inline text-[10px] uppercase tracking-wider opacity-70">
        {label}
      </span>
    </span>
  );
}

function DeleteDialog({
  invitation,
  allInvitationCodes,
  reassignTarget,
  onReassignChange,
  onCancel,
  onConfirm,
  isPending,
  error,
}: {
  invitation: InvitationWithGuests;
  allInvitationCodes: string[];
  reassignTarget: string;
  onReassignChange: (v: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
  isPending: boolean;
  error: string | null;
}) {
  const hasGuests = invitation.guests.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="del-inv-title"
    >
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        onClick={() => !isPending && onCancel()}
      />

      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200">
        <div className="px-6 py-4 border-b border-slate-200">
          <p className="text-[11px] uppercase tracking-widest text-slate-400">
            Potvrdenie
          </p>
          <h2 id="del-inv-title" className="font-serif text-2xl text-sky-900">
            Zmazať pozvánku?
          </h2>
        </div>

        <div className="px-6 py-5 space-y-3 text-sm text-slate-700">
          <p>
            Naozaj zmazať pozvánku{" "}
            <span className="font-mono bg-slate-100 rounded px-1.5 py-0.5">
              {invitation.inviteCode}
            </span>
            {invitation.name && (
              <>
                {" "}
                (<span className="italic">{invitation.name}</span>)
              </>
            )}
            ?
          </p>

          {hasGuests && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
              <p className="text-amber-900">
                ⚠ Táto pozvánka má {invitation.guests.length} pripojených
                hostí. Vyber, kam ich presunúť:
              </p>
              <select
                value={reassignTarget}
                onChange={(e) => onReassignChange(e.target.value)}
                disabled={isPending}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-300"
              >
                <option value="">— vyber cieľ —</option>
                {allInvitationCodes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          )}

          {error && <p className="text-xs text-rose-600">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 bg-slate-50 border-t border-slate-200 rounded-b-2xl">
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm hover:bg-slate-100 disabled:opacity-50"
          >
            Zrušiť
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isPending || (hasGuests && !reassignTarget)}
            className="px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-medium hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isPending ? "Mažem…" : "Zmazať"}
          </button>
        </div>
      </div>
    </div>
  );
}
