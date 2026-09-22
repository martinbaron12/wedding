"use client";

import { useState, useTransition } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useRouter } from "next/navigation";

import {
  deleteGuest,
  updateGuestCategory,
  updateGuestInvitationId,
  updateGuestName,
  updateGuest,
  type UpdateGuestInput,
} from "@/app/actions/guests";
import type { Guest, GuestCategory } from "@/db/schema";

import { CATEGORY_META, CATEGORY_ORDER, UNCATEGORIZED_META } from "./categories";
import ConfirmDialog from "./ConfirmDialog";
import GuestDetailModal from "./GuestDetailModal";

/**
 * Kompaktný sortable riadok tabuľky hostí.
 *
 * Inline editovateľné:
 *   • drag handle (poradie)
 *   • meno
 *   • ID pozvánky
 *   • kategória (dropdown, farebne odlíšená)
 *   • „pozvánka doručená" (checkbox – admin flag)
 *
 * Read-only:
 *   • „odoslané (RSVP)"
 *
 * Zvyšné polia + hlbšia úprava sú v detail modale.
 */
export default function GuestRow({ guest }: { guest: Guest }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: guest.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  // Lokálny stav pre inline editovateľné polia. Inicializuje sa z `guest`.
  const [name, setName] = useState(guest.name);
  const [invitationId, setInvitationId] = useState(guest.invitationId);
  const [invitationSent, setInvitationSent] = useState(guest.invitationSent);
  const [category, setCategory] = useState<GuestCategory | null>(guest.category);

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

  return (
    <>
      <tr
        ref={setNodeRef}
        style={style}
        className={`border-t border-slate-100 align-middle border-l-4 ${meta.rowBar} ${meta.rowBg} ${
          isDragging ? "opacity-60 shadow-lg z-10 relative" : ""
        }`}
      >
        {/* Drag handle */}
        <td className="pl-3 pr-1 py-2 w-8">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label="Presunúť riadok"
            className="w-6 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-grab active:cursor-grabbing select-none"
            title="Presunúť"
          >
            ⠿
          </button>
        </td>

        {/* Meno (inline edit) */}
        <td className="px-2 py-2">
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
            className="w-full min-w-36 px-2 py-1 rounded border border-transparent hover:border-slate-200 focus:border-sky-300 focus:bg-white focus:outline-none text-sm font-medium text-slate-800 bg-transparent"
          />
          {error && (
            <div className="text-[10px] text-red-600 mt-1 px-2">{error}</div>
          )}
        </td>

        {/* ID pozvánky (inline edit) */}
        <td className="px-2 py-2">
          <input
            type="text"
            value={invitationId}
            onChange={(e) => setInvitationId(e.target.value)}
            onBlur={(e) => saveInvitationId(e.target.value.trim())}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") {
                setInvitationId(guest.invitationId);
                (e.target as HTMLInputElement).blur();
              }
            }}
            className="w-28 px-2 py-1 rounded border border-transparent hover:border-slate-200 focus:border-sky-300 focus:bg-white focus:outline-none text-xs text-slate-600 font-mono bg-transparent"
          />
        </td>

        {/* Kategória (dropdown) */}
        <td className="px-2 py-2">
          <div
            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full border ${meta.chipBg} ${meta.chipBorder}`}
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
          <label className="inline-flex items-center justify-center gap-2 cursor-pointer">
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
              onClick={() => setDetailOpen(true)}
              className="px-3 py-1.5 rounded-lg border border-sky-300 text-sky-700 text-xs font-medium hover:bg-sky-50 bg-white"
            >
              Detail
            </button>
            <button
              type="button"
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
                <span className="font-mono text-slate-700">
                  {guest.invitationId}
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
