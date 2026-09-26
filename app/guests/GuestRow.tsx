"use client";

import { useState, useTransition } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useRouter } from "next/navigation";

import {
  deleteGuest,
  updateGuestCategory,
  updateGuestInvitationId,
  updateGuestIsChild,
  updateGuestName,
  updateGuest,
  type UpdateGuestInput,
} from "@/app/actions/guests";
import { formatInvitationLabelByCode } from "@/app/invitations/formatInvitation";
import type { Guest, GuestCategory, Invitation } from "@/db/schema";

import { CATEGORY_META, CATEGORY_ORDER, UNCATEGORIZED_META } from "./categories";
import ConfirmDialog from "./ConfirmDialog";
import GuestDetailModal from "./GuestDetailModal";
import InvitationSelect from "./InvitationSelect";

/**
 * Kompaktný sortable riadok tabuľky hostí.
 *
 * Inline editovateľné:
 *   • drag handle (poradie)
 *   • meno
 *   • pozvánka (dropdown „Meno rodiny (kód)" — viď InvitationSelect)
 *   • kategória (dropdown, farebne odlíšená)
 *   • „pozvánka doručená" (checkbox – admin flag)
 *
 * Read-only:
 *   • „odoslané (RSVP)"
 *
 * Zvyšné polia + hlbšia úprava sú v detail modale.
 */
export default function GuestRow({
  guest,
  invitations,
  dragDisabled = false,
}: {
  guest: Guest;
  invitations: Invitation[];
  dragDisabled?: boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: guest.id, disabled: dragDisabled });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  // Lokálny stav pre inline editovateľné polia. Inicializuje sa z `guest`.
  const [name, setName] = useState(guest.name);
  const [invitationId, setInvitationId] = useState(guest.invitationId);
  const [invitationSent, setInvitationSent] = useState(guest.invitationSent);
  const [category, setCategory] = useState<GuestCategory | null>(guest.category);
  const [isChild, setIsChild] = useState(guest.isChild);

  // Sync z `guest` prop, keď sa zmení (napr. po router.refresh() z modalu
  // alebo po revalidatePath v inej server action). Použitý React "prev"
  // pattern namiesto useEffect + setState, aby sme sa vyhli ESLint
  // `react-hooks/set-state-in-effect` a kaskádovým renderom.
  // Viď https://react.dev/learn/you-might-not-need-an-effect
  const [prevGuest, setPrevGuest] = useState(guest);
  if (prevGuest !== guest) {
    setPrevGuest(guest);
    setName(guest.name);
    setInvitationId(guest.invitationId);
    setInvitationSent(guest.invitationSent);
    setCategory(guest.category);
    setIsChild(guest.isChild);
  }

  // Farby počítame z lokálneho `category` (nie z prop `guest.category`),
  // aby sa vzhľad zmenil okamžite po prepnutí dropdownu — bez čakania
  // na revalidáciu z DB.
  const meta = category ? CATEGORY_META[category] : UNCATEGORIZED_META;

  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, startDeleteTransition] = useTransition();
  const router = useRouter();

  function handleDelete() {
    setError(null);
    startDeleteTransition(async () => {
      try {
        await deleteGuest(guest.id);
        setDeleteOpen(false);
        router.refresh();
      } catch (e) {
        console.error(e);
        setError(e instanceof Error ? e.message : "Chyba pri mazaní");
        setDeleteOpen(false);
      }
    });
  }

  function saveName(next: string) {
    if (next === guest.name) return;
    setError(null);
    startTransition(async () => {
      try {
        await updateGuestName(guest.id, next);
      } catch (e) {
        console.error(e);
        setError(e instanceof Error ? e.message : "Chyba pri ukladaní");
        setName(guest.name);
      }
    });
  }

  function saveInvitationId(next: string) {
    if (next === guest.invitationId) return;
    setError(null);
    startTransition(async () => {
      try {
        await updateGuestInvitationId(guest.id, next);
      } catch (e) {
        console.error(e);
        setError(e instanceof Error ? e.message : "Chyba pri ukladaní");
        setInvitationId(guest.invitationId);
      }
    });
  }

  function saveCategory(next: GuestCategory | null) {
    setCategory(next);
    setError(null);
    startTransition(async () => {
      try {
        await updateGuestCategory(guest.id, next);
      } catch (e) {
        console.error(e);
        setError(e instanceof Error ? e.message : "Chyba pri ukladaní");
        setCategory(guest.category);
      }
    });
  }

  function saveInvitationSent(next: boolean) {
    setInvitationSent(next);
    setError(null);

    // pošleme kompletný payload (aby sa ostatné polia nezmenili)
    const payload: UpdateGuestInput = {
      invitationId: guest.invitationId,
      name: guest.name,
      attendance: guest.attendance,
      accommodation: guest.accommodation,
      intolerances: guest.intolerances,
      dietNote: guest.dietNote,
      song: guest.song,
      message: guest.message,
      submitted: guest.submitted,
      submittedAt: guest.submittedAt ? guest.submittedAt.toISOString() : null,
      invitationSent: next,
      category: guest.category,
      isChild: guest.isChild,
    };

    startTransition(async () => {
      try {
        await updateGuest(guest.id, payload);
      } catch (e) {
        console.error(e);
        setError(e instanceof Error ? e.message : "Chyba pri ukladaní");
        setInvitationSent(!next);
      }
    });
  }

  function saveIsChild(next: boolean) {
    setIsChild(next);
    setError(null);
    startTransition(async () => {
      try {
        await updateGuestIsChild(guest.id, next);
      } catch (e) {
        console.error(e);
        setError(e instanceof Error ? e.message : "Chyba pri ukladaní");
        setIsChild(!next);
      }
    });
  }



  return (
    <>
      <tr
        ref={setNodeRef}
        style={style}
        className={`border-t border-slate-100 align-middle border-l-4 ${meta.rowBar} ${meta.rowBg} cursor-pointer md:cursor-default active:bg-slate-100/60 md:active:bg-transparent transition-colors ${
          isDragging ? "opacity-60 shadow-lg z-10 relative" : ""
        }`}
      >
        {/* Drag handle */}
        <td className="pl-3 pr-1 py-2 w-8">
          <button
            type="button"
            data-row-action
            {...(dragDisabled ? {} : attributes)}
            {...(dragDisabled ? {} : listeners)}
            disabled={dragDisabled}
            aria-label={
              dragDisabled
                ? "Zmena poradia je vypnutá počas filtrovania"
                : "Presunúť riadok"
            }
            /*
             * touchAction: 'none' je kľúčové pre mobile — bez toho by
             * prehliadač zachytil touch gesto ako natívny scroll a
             * TouchSensor by sa nikdy nedostal k slovu. Aplikujeme len
             * na handle (nie na celý riadok), aby sa dala tabuľka
             * v okolí voľne scrollovať. Pri vypnutom dragu sa vraciame
             * k defaultu `auto` (na disabled handle beztak nič nerobí).
             */
            style={{ touchAction: dragDisabled ? "auto" : "none" }}
            className={`w-8 h-10 md:w-6 md:h-8 flex items-center justify-center select-none text-lg ${
              dragDisabled
                ? "text-slate-300 cursor-not-allowed"
                : "text-slate-400 hover:text-slate-700 cursor-grab active:cursor-grabbing"
            }`}
            title={
              dragDisabled
                ? "Vyčisti filter na zmenu poradia"
                : "Presunúť"
            }
          >
            ⠿
          </button>
        </td>

        {/* Meno (inline edit) + prípadný „dieťa" badge */}
        <td className="px-2 py-2">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={(e) => saveName(e.target.value.trim())}
              onKeyDown={(e) => {
                if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                if (e.key === "Escape") {
                  setName(guest.name);
                  (e.target as HTMLInputElement).blur();
                }
              }}
              /*
               * `pointer-events-none md:pointer-events-auto`:
               * na mobile tap prejde cez input priamo na <tr>
               * (klik otvorí detail), na desktop input funguje normálne.
               */
              className="flex-1 min-w-36 px-2 py-1 rounded border border-transparent hover:border-slate-200 focus:border-sky-300 focus:bg-white focus:outline-none text-sm font-medium text-slate-800 bg-transparent pointer-events-none md:pointer-events-auto"
            />
            {isChild && (
              <span
                title="Dieťa"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-100 border border-amber-200 text-amber-800 text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap"
              >
                <span aria-hidden="true">🧒</span>
                dieťa
              </span>
            )}
            {/* Detail button — iba na mobile, vedľa mena.
                Na desktope je ukrytý; tam ostáva pôvodné tlačidlo v stĺpci Akcie. */}
            <button
              type="button"
              data-row-action
              onClick={() => setDetailOpen(true)}
              className="md:hidden shrink-0 px-3 py-1.5 rounded-lg border border-sky-300 text-sky-700 text-xs font-medium hover:bg-sky-50 bg-white"
            >
              Detail
            </button>
          </div>
          {error && (
            <div className="text-[10px] text-red-600 mt-1 px-2">{error}</div>
          )}
        </td>

        {/* Pozvánka (inline dropdown „Meno (kód)") */}
        <td className="px-2 py-2">
          <InvitationSelect
            value={invitationId}
            onChange={(next) => {
              setInvitationId(next);
              saveInvitationId(next);
            }}
            invitations={invitations}
            ariaLabel={`Pozvánka pre ${guest.name}`}
            className="max-w-[16rem] w-full px-2 py-1 rounded border border-transparent hover:border-slate-200 focus:border-sky-300 focus:bg-white focus:outline-none text-xs text-slate-700 bg-transparent pointer-events-none md:pointer-events-auto"
          />
        </td>

        {/* Kategória (dropdown) */}
        <td className="px-2 py-2">
          <div
            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full border ${meta.chipBg} ${meta.chipBorder} pointer-events-none md:pointer-events-auto`}
          >
            <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
            <select
              value={category ?? ""}
              onChange={(e) =>
                saveCategory(
                  e.target.value === "" ? null : (e.target.value as GuestCategory),
                )
              }
              className={`text-xs font-medium bg-transparent border-0 focus:outline-none cursor-pointer ${meta.chipText}`}
            >
              <option value="">Bez kategórie</option>
              {CATEGORY_ORDER.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_META[c].label}
                </option>
              ))}
            </select>
          </div>
        </td>

        {/* Pozvánka doručená */}
        <td className="px-2 py-2 text-center">
          <label className="inline-flex items-center justify-center gap-2 cursor-pointer pointer-events-none md:pointer-events-auto">
            <input
              type="checkbox"
              checked={invitationSent}
              onChange={(e) => saveInvitationSent(e.target.checked)}
              className="w-4 h-4 accent-emerald-600"
            />
            <span className="text-xs text-slate-500">
              {invitationSent ? "áno" : "nie"}
            </span>
          </label>
        </td>

        {/* Odoslané (RSVP) — iba read-only */}
        <td className="px-2 py-2 text-center">
          {guest.submitted ? (
            <span className="inline-block px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 text-xs font-medium">
              ✓ áno
            </span>
          ) : (
            <span className="text-xs text-slate-400">nie</span>
          )}
        </td>

        {/* Akcie */}
        <td className="px-3 py-2 text-right">
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              data-row-action
              onClick={() => saveIsChild(!isChild)}
              aria-pressed={isChild}
              aria-label={
                isChild
                  ? `Zrušiť označenie dieťaťa pre ${guest.name}`
                  : `Označiť ${guest.name} ako dieťa`
              }
              title={isChild ? "Označené ako dieťa – klikni na zrušenie" : "Označiť ako dieťa"}
              className={`w-8 h-8 flex items-center justify-center rounded-lg border text-base leading-none transition-colors ${
                isChild
                  ? "bg-amber-100 border-amber-300 text-amber-700 hover:bg-amber-200"
                  : "bg-white border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-slate-600"
              }`}
            >
              <span aria-hidden="true">🧒</span>
            </button>
            <button
              type="button"
              data-row-action
              onClick={() => setDetailOpen(true)}
              className="hidden md:inline-flex px-3 py-1.5 rounded-lg border border-sky-300 text-sky-700 text-xs font-medium hover:bg-sky-50 bg-white"
            >
              Detail
            </button>
            <button
              type="button"
              data-row-action
              onClick={() => setDeleteOpen(true)}
              aria-label={`Vymazať hosťa ${guest.name}`}
              title="Vymazať"
              className="w-8 h-8 flex items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 bg-white"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-4 h-4"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M8.75 1A2.75 2.75 0 0 0 6 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 1 0 .23 1.482l.149-.022.841 10.518A2.75 2.75 0 0 0 7.596 19h4.807a2.75 2.75 0 0 0 2.742-2.53l.841-10.52.149.023a.75.75 0 0 0 .23-1.482A41.03 41.03 0 0 0 14 4.193V3.75A2.75 2.75 0 0 0 11.25 1h-2.5ZM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4ZM8.58 7.72a.75.75 0 0 0-1.5.06l.3 7.5a.75.75 0 1 0 1.5-.06l-.3-7.5Zm4.34.06a.75.75 0 1 0-1.5-.06l-.3 7.5a.75.75 0 1 0 1.5.06l.3-7.5Z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>
        </td>
      </tr>

      <GuestDetailModal
        guest={guest}
        invitations={invitations}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Vymazať hosťa?"
        variant="danger"
        confirmLabel="Vymazať"
        cancelLabel="Zrušiť"
        isBusy={isDeleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        message={
          <>
            Naozaj chceš permanentne vymazať hosťa{" "}
            <strong className="text-slate-800">{guest.name}</strong>
            {guest.invitationId && (
              <>
                {" "}
                (pozvánka{" "}
                <span className="text-slate-700">
                  {formatInvitationLabelByCode(guest.invitationId, invitations)}
                </span>
                )
              </>
            )}
            ? Táto akcia sa nedá vrátiť späť.
          </>
        }
      />
    </>
  );
}
