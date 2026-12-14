"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  deleteInvitation,
  setInvitationSent,
  updateInvitation,
  updateInvitationVisit,
  type InvitationWithGuests,
} from "@/app/actions/invitations";

import { deliveryOf, formatDay } from "@/app/lib/visits";

import InvitationSelect from "@/app/guests/InvitationSelect";

import GuestMiniRow from "./GuestMiniRow";
import VisitModal from "./navstevy/VisitModal";
import InlineText from "./InlineText";
import InvitationNote from "./InvitationNote";
import { isPlainClick } from "./isPlainClick";

/**
 * Jedna karta = jedna pozvánka + zoznam jej hostí (rozbaliteľný).
 *
 * Zobrazuje agregované RSVP štatistiky (koľko potvrdilo / odmietlo / nejasné)
 * na prvý pohľad, bez nutnosti rozklikávať detail. Ak má pozvánka meno
 * (napr. „Novákovci"), zobrazí ho ako hlavný nadpis; ak nie, ukáže len kód.
 *
 * Ak je `focused=true` (deep-link `?highlight=<code>` z /guests), karta:
 *  1) sa auto-rozbalí (aby bol vidno zoznam hostí)
 *  2) scrolluje sa do stredu viewportu
 *  3) na ~2.5s zvýrazní ring okolo seba (potom sa efekt jemne stratí)
 */
type CardStatus = "notSent" | "sent" | "allYes" | "allNo" | "mixed";

/**
 * Farby karty: biela = nedoručená, oranžová = doručená (čaká sa na
 * odpovede), zelená = všetci prídu, červená = nikto nepríde,
 * žltá = niekto áno, niekto nie.
 */
const CARD_TONES: Record<CardStatus, { card: string; footer: string }> = {
  notSent: {
    card: "bg-white border-brand-100",
    footer: "border-slate-100 bg-brand-50/60",
  },
  sent: {
    card: "bg-orange-50 border-orange-200",
    footer: "border-orange-100 bg-orange-100/50",
  },
  allYes: {
    card: "bg-emerald-50 border-emerald-200",
    footer: "border-emerald-100 bg-emerald-100/50",
  },
  allNo: {
    card: "bg-rose-50 border-rose-200",
    footer: "border-rose-100 bg-rose-100/50",
  },
  mixed: {
    card: "bg-yellow-50 border-yellow-200",
    footer: "border-yellow-100 bg-yellow-100/60",
  },
};

export default function InvitationCard({
  invitation,
  allInvitations,
  highlight,
  focused = false,
}: {
  invitation: InvitationWithGuests;
  /** Všetky pozvánky — pre výber pozvánky v detaile hosťa. */
  allInvitations: InvitationWithGuests[];
  /** Aktuálne query — na jemné zvýraznenie v mene. */
  highlight?: string;
  /** Deep-link zvýraznenie — auto-expand + scroll + ring. */
  focused?: boolean;
}) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(focused);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reassignTarget, setReassignTarget] = useState<string>("");
  const [isPending, startTransition] = useTransition();

  // Ref na koreň karty — používame na scrollIntoView pri deep-link zvýraznení.
  const cardRef = useRef<HTMLLIElement>(null);
  // Ring highlight sa po pár sekundách vypne, aby nezostal permanentne
  // vizuálny šum na stránke.
  const [highlightRing, setHighlightRing] = useState(focused);

  useEffect(() => {
    if (!focused) return;
    // scrollIntoView s block: 'center' je najlepšia UX pri hlbokom linku —
    // karta pristane v strede obrazovky, nie na okraji za sticky navom.
    cardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    const t = setTimeout(() => setHighlightRing(false), 2500);
    return () => clearTimeout(t);
  }, [focused]);

  const guestsCount = invitation.guests.length;
  const submittedCount = invitation.guests.filter((g) => g.submitted).length;
  const attending = invitation.guests.filter(
    (g) => g.attendance === "yes",
  ).length;
  const declined = invitation.guests.filter(
    (g) => g.attendance === "no",
  ).length;
  const unsure = invitation.guests.filter(
    (g) => g.attendance === "unsure",
  ).length;

  // Optimistický lokálny stav pre „pozvánka doručená" — aby toggle zareagoval
  // okamžite bez čakania na server round-trip. Pri chybe robíme rollback.
  const [sent, setSent] = useState(invitation.invitationSent);
  const [prevSentSource, setPrevSentSource] = useState(invitation.invitationSent);
  if (prevSentSource !== invitation.invitationSent) {
    setPrevSentSource(invitation.invitationSent);
    setSent(invitation.invitationSent);
  }

  function toggleSent() {
    const next = !sent;
    setSent(next);
    setError(null);
    startTransition(async () => {
      try {
        await setInvitationSent(invitation.id, next);
      } catch (err) {
        console.error(err);
        setSent(!next);
        setError(err instanceof Error ? err.message : "Chyba pri ukladaní.");
        setTimeout(() => setError(null), 4000);
      }
    });
  }

  // Poznámka — optimisticky, pri chybe rollback.
  const [note, setNote] = useState(invitation.visitNote);
  const [prevNoteSource, setPrevNoteSource] = useState(invitation.visitNote);
  if (prevNoteSource !== invitation.visitNote) {
    setPrevNoteSource(invitation.visitNote);
    setNote(invitation.visitNote);
  }

  function saveNote(next: string) {
    const before = note;
    setNote(next);
    setError(null);
    startTransition(async () => {
      try {
        await updateInvitationVisit(invitation.id, { visitNote: next });
      } catch (err) {
        console.error(err);
        setNote(before);
        setError(err instanceof Error ? err.message : "Chyba pri ukladaní.");
        setTimeout(() => setError(null), 4000);
      }
    });
  }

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

  // Farba karty podľa stavu pozvánky. Nedoručená je vždy biela; pri
  // doručenej rozhodujú odpovede, až keď odpovedali všetci áno/nie.
  const allAnswered = hasGuests && attending + declined === guestsCount;
  const status: CardStatus = !sent
    ? "notSent"
    : !allAnswered
      ? "sent"
      : attending === guestsCount
        ? "allYes"
        : declined === guestsCount
          ? "allNo"
          : "mixed";
  const tone = CARD_TONES[status];

  return (
    <li
      ref={cardRef}
      className={`rounded-2xl border shadow-sm shadow-brand-500/10 overflow-hidden transition-all duration-500 ${
        highlightRing
          ? // Deep-link fokus preváži cez farbu — chceme jasné vizuálne
            // označenie „toto je karta, ktorú si hľadal".
            "bg-white border-brand-400 ring-4 ring-brand-200 shadow-md"
          : tone.card
      }`}
    >
      {/* Hlavička karty */}
      <div
        onClick={(e) => isPlainClick(e) && setShowDetail(true)}
        className="px-4 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 cursor-pointer"
      >
        {/* Ľavý blok: meno + kód (oba inline editovateľné) */}
        <div className="flex-1 min-w-[12rem]">
          <div className="flex items-baseline gap-2 flex-wrap">
            <InlineText
              value={invitation.name}
              onSave={(v) => commitUpdate({ name: v })}
              placeholder="+ meno rodiny/skupiny"
              maxLength={255}
              className="font-serif text-lg sm:text-xl text-brand-900 leading-tight"
              inputClassName="font-serif text-lg w-full max-w-md"
              emptyClassName="text-slate-400 italic font-serif text-base"
              highlight={highlight}
            />
            <InlineText
              value={invitation.inviteCode}
              onSave={(v) => commitUpdate({ inviteCode: v })}
              placeholder="kód"
              maxLength={32}
              className="font-mono text-[11px] text-slate-500 bg-white/80 ring-1 ring-brand-100 rounded-md px-1.5 py-px"
              inputClassName="font-mono text-xs w-40"
              highlight={highlight}
            />
          </div>

          <InvitationNote value={note} onSave={saveNote} className="mt-1" />

          {error && (
            <p className="mt-2 text-xs text-rose-600">{error}</p>
          )}
        </div>

        {/* Pravý blok: štatistiky */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Pozvánka doručená — klikací toggle (per-invitation admin flag).
              Jasne odlíšený od read-only badge-ov: cursor-pointer, hover.
              Vyzerá „aktívne" zeleno keď je true, „vypnuté" prerušovane keď false. */}
          <button
            type="button"
            onClick={toggleSent}
            aria-pressed={sent}
            aria-label={
              sent
                ? "Zrušiť príznak: pozvánka doručená"
                : "Označiť: pozvánka doručená"
            }
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border text-xs font-medium transition-colors ${
              sent
                ? "bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100"
                : "bg-white border-brand-200 border-dashed text-slate-500 hover:bg-brand-50 hover:border-slate-400"
            }`}
            title={
              sent ? "Doručené — klikni na zrušenie" : "Klikni na označenie ako doručené"
            }
          >
            <span aria-hidden="true">📬</span>
            <span>{sent ? "doručené" : "nedoručené"}</span>
          </button>

          {(invitation.delivery || invitation.city) && (() => {
            const badgeCls =
              "inline-flex items-center gap-1 px-2 py-1 rounded-full border border-brand-200 bg-white text-xs text-brand-800 hover:bg-brand-50 transition-colors";
            const content = (
              <>
                <span aria-hidden="true">{invitation.delivery ? deliveryOf(invitation.delivery).emoji : "📍"}</span>
                <span>
                  {invitation.delivery === "personal" && invitation.visitDate
                    ? `${formatDay(invitation.visitDate, true)}${invitation.visitTime ? ` ${invitation.visitTime}` : ""}`
                    : invitation.delivery
                      ? deliveryOf(invitation.delivery).label
                      : ""}
                  {invitation.city && `${invitation.delivery ? " · " : ""}${invitation.city}`}
                </span>
              </>
            );
            return invitation.delivery === "personal" ? (
              <Link href={`/invitations/navstevy?p=${invitation.id}`} title="Ukázať na trase návštev" className={badgeCls}>
                {content}
              </Link>
            ) : (
              <button type="button" onClick={() => setShowDetail(true)} title="Otvoriť detail" className={badgeCls}>
                {content}
              </button>
            );
          })()}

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
              {/* Potvrdené = koľko hostí z pozvánky odoslalo RSVP formulár.
                  Per-guest údaj (`guests.submitted`) agregovaný ako n/x. */}
              <StatBadge
                emoji="📝"
                value={`${submittedCount}/${guestsCount}`}
                label="potvrdené"
                tone={
                  submittedCount === guestsCount ? "emerald" : "slate"
                }
              />
            </>
          )}
        </div>
      </div>

      {/* Panel akcií (expand + delete). Podfarbenie zladíme s hlavnou kartou. */}
      <div
        className={`flex items-center justify-between gap-3 px-4 py-1 border-t ${
          highlightRing ? CARD_TONES.notSent.footer : tone.footer
        }`}
      >
        <button
          type="button"
          onClick={() => setExpanded((x) => !x)}
          className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-brand-700 font-medium"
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
          onClick={() => setShowDetail(true)}
          className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 hover:bg-white/80 px-2.5 py-1 rounded-full transition-colors"
        >
          <span aria-hidden="true">🔎</span> Detail
        </button>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setReassignTarget("");
            setShowDeleteDialog(true);
          }}
          disabled={isPending}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-50 px-2.5 py-1 rounded-full transition-colors"
          aria-label={`Zmazať pozvánku ${invitation.inviteCode}`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M8.75 1A2.75 2.75 0 0 0 6 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 1 0 .23 1.482l.149-.022.841 10.518A2.75 2.75 0 0 0 7.596 19h4.807a2.75 2.75 0 0 0 2.742-2.53l.841-10.52.149.023a.75.75 0 0 0 .23-1.482A41.03 41.03 0 0 0 14 4.193V3.75A2.75 2.75 0 0 0 11.25 1h-2.5ZM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4ZM8.58 7.72a.75.75 0 0 0-1.5.06l.3 7.5a.75.75 0 1 0 1.5-.06l-.3-7.5Zm4.34.06a.75.75 0 1 0-1.5-.06l-.3 7.5a.75.75 0 1 0 1.5.06l.3-7.5Z"
              clipRule="evenodd"
            />
          </svg>
          Zmazať
        </button>
      </div>

      {/* Zoznam hostí — rozbaliteľný */}
      {expanded && (
        <div className="border-t border-white/60 bg-white/60">
          {hasGuests ? (
            <ul className="divide-y divide-brand-50">
              {invitation.guests.map((g) => (
                <GuestMiniRow key={g.id} guest={g} highlight={highlight} invitations={allInvitations} />
              ))}
            </ul>
          ) : (
            <p className="text-center text-slate-500 text-sm py-6">
              Na túto pozvánku ešte nikto nie je pripojený.
            </p>
          )}
        </div>
      )}

      {showDetail && (
        <VisitModal
          mode="detail"
          invitation={{ ...invitation, visitNote: note, invitationSent: sent }}
          onClose={() => setShowDetail(false)}
          onSave={async (patch) => {
            try {
              await updateInvitationVisit(invitation.id, patch);
              if (patch.visitNote !== undefined) setNote(patch.visitNote);
              if (patch.invitationSent !== undefined) setSent(patch.invitationSent);
              router.refresh();
              return true;
            } catch (err) {
              console.error(err);
              setError(err instanceof Error ? err.message : "Chyba pri ukladaní.");
              setTimeout(() => setError(null), 5000);
              return false;
            }
          }}
        />
      )}

      {/* Delete confirm dialog */}
      {showDeleteDialog && (
        <DeleteDialog
          invitation={invitation}
          allInvitations={allInvitations}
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
    slate: "bg-white/80 border-slate-200 text-slate-600",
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
  allInvitations,
  reassignTarget,
  onReassignChange,
  onCancel,
  onConfirm,
  isPending,
  error,
}: {
  invitation: InvitationWithGuests;
  allInvitations: InvitationWithGuests[];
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

      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl shadow-brand-900/20 border border-brand-100">
        <div className="px-6 py-4 border-b border-brand-100">
          <p className="text-[11px] uppercase tracking-widest text-slate-400">
            Potvrdenie
          </p>
          <h2 id="del-inv-title" className="font-serif text-2xl text-brand-900">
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
              <InvitationSelect
                value={reassignTarget}
                onChange={onReassignChange}
                invitations={allInvitations.filter((i) => i.id !== invitation.id)}
                allowEmpty
                emptyLabel="— vyber cieľ —"
                disabled={isPending}
                ariaLabel="Presunúť hostí na pozvánku"
                className="w-full px-3 py-2 rounded-lg border border-brand-100 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
              />
            </div>
          )}

          {error && <p className="text-xs text-rose-600">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 bg-brand-50 border-t border-brand-100 rounded-b-3xl">
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            className="px-4 py-2 rounded-lg border border-brand-200 text-slate-700 text-sm hover:bg-slate-100 disabled:opacity-50"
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
