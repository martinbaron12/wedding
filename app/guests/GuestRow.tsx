"use client";

import { useState, useTransition } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  deleteGuest,
  updateGuestCategory,
  updateGuestIsChild,
  updateGuestName,
} from "@/app/actions/guests";
import { formatInvitationLabelByCode } from "@/app/invitations/formatInvitation";
import type { Guest, Invitation } from "@/db/schema";

import { useCategories } from "./CategoriesContext";
import { categoryMeta } from "./categories";
import ConfirmDialog from "./ConfirmDialog";
import GuestDetailModal from "./GuestDetailModal";
import ResetRsvpButton from "./ResetRsvpButton";

/** „Mamina Majka" → „MM", „Kubo" → „K" */
function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Kompaktný sortable riadok tabuľky hostí.
 *
 * Inline editovateľné:
 *   • drag handle (poradie)
 *   • meno
 *   • kategória (dropdown, farebne odlíšená)
 *   • „pozvánka doručená" (checkbox – admin flag)
 *
 * Read-only + navigácia:
 *   • pozvánka — chip s menom rodiny, klik naviguje na
 *     /invitations?highlight=<kód>, kde sa daná karta rozbalí,
 *     zvýrazní a v-scrolne do viditeľnosti. Zmenu pozvánky robí admin
 *     v detail modale alebo priamo v /invitations.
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
  const categories = useCategories();
  const [categoryId, setCategoryId] = useState<number | null>(guest.categoryId);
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
    setCategoryId(guest.categoryId);
    setIsChild(guest.isChild);
  }

  // Farby počítame z lokálneho `categoryId` (nie z prop `guest.categoryId`),
  // aby sa vzhľad zmenil okamžite po prepnutí dropdownu — bez čakania
  // na revalidáciu z DB.
  const meta = categoryMeta(categories, categoryId);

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

  function saveCategory(next: number | null) {
    setCategoryId(next);
    setError(null);
    startTransition(async () => {
      try {
        await updateGuestCategory(guest.id, next);
      } catch (e) {
        console.error(e);
        setError(e instanceof Error ? e.message : "Chyba pri ukladaní");
        setCategoryId(guest.categoryId);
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
        className={`group border-t border-brand-50 first:border-t-0 align-middle hover:bg-brand-50/40 cursor-pointer md:cursor-default transition-colors ${
          isDragging ? "opacity-70 bg-white shadow-lg z-10 relative" : ""
        }`}
      >
        {/* Drag handle */}
        <td className="pl-4 pr-1 py-2.5 w-8">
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
                ? "text-slate-200 cursor-not-allowed"
                : "text-slate-300 hover:text-brand-500 cursor-grab active:cursor-grabbing"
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
        <td className="px-2 py-2.5">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-[11px] font-semibold tracking-wide ${meta.avatar}`}
            >
              {initials(name)}
            </span>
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
              className="flex-1 min-w-36 px-2 py-1 rounded-lg border border-transparent hover:border-brand-100 focus:border-brand-300 focus:bg-white focus:outline-none text-sm font-medium text-slate-800 bg-transparent pointer-events-none md:pointer-events-auto"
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
              className="md:hidden shrink-0 px-3 py-1.5 rounded-full bg-brand-50 text-brand-700 text-xs font-medium hover:bg-brand-100"
            >
              Detail
            </button>
          </div>
          {error && (
            <div className="text-[10px] text-red-600 mt-1 px-2">{error}</div>
          )}
        </td>

        {/* Pozvánka — klikací chip, ktorý naviguje na detail v /invitations.
            Ak je pozvánka daného hosťa doručená, chip má jemne svetlozelené
            pozadie + malú ikonku 📬 pred menom (rovnako ako na /invitations
            je celá karta doručenej pozvánky zelená). Pre orphan hostí
            (neznáma pozvánka) chip zostáva neutrálny. */}
        <td className="px-2 py-2.5">
          {(() => {
            const currentInvitation = invitations.find(
              (i) => i.inviteCode === guest.invitationId,
            );
            const invSent = currentInvitation?.invitationSent ?? false;
            return (
              <Link
                href={`/invitations?highlight=${encodeURIComponent(guest.invitationId)}`}
                data-row-action
                className={`group inline-flex items-center gap-1.5 max-w-[16rem] px-2 py-1 rounded-lg border transition-colors pointer-events-none md:pointer-events-auto focus:outline-none focus:ring-2 focus:ring-brand-300 hover:border-brand-200 hover:bg-brand-50 ${
                  invSent
                    ? "border-emerald-200 bg-emerald-50/70"
                    : "border-transparent"
                }`}
                title={
                  invSent
                    ? "Pozvánka doručená — otvoriť detail"
                    : "Pozvánka zatiaľ nedoručená — otvoriť detail"
                }
              >
                {invSent && (
                  <span
                    aria-label="Pozvánka doručená"
                    className="shrink-0 text-emerald-600 text-[13px] leading-none"
                    title="Pozvánka doručená"
                  >
                    📬
                  </span>
                )}
                <span
                  className={`truncate text-xs font-medium group-hover:text-brand-800 ${
                    invSent ? "text-emerald-900" : "text-slate-700"
                  }`}
                >
                  {formatInvitationLabelByCode(guest.invitationId, invitations)}
                </span>
                <span
                  className="shrink-0 text-slate-300 group-hover:text-brand-500 transition-colors"
                  aria-hidden="true"
                >
                  ↗
                </span>
              </Link>
            );
          })()}
        </td>

        {/* Kategória (dropdown) */}
        <td className="px-2 py-2.5">
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${meta.chipBg} ${meta.chipBorder} pointer-events-none md:pointer-events-auto`}
          >
            <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
            <select
              value={categories.some((c) => c.id === categoryId) ? String(categoryId) : ""}
              onChange={(e) => saveCategory(e.target.value === "" ? null : Number(e.target.value))}
              className={`text-xs font-medium bg-transparent border-0 focus:outline-none cursor-pointer ${meta.chipText}`}
            >
              <option value="">Bez kategórie</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </td>

        {/* Odoslané (RSVP) — read-only, admin ho môže resetovať */}
        <td className="px-2 py-2.5 text-center">
          {guest.submitted ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-50 ring-1 ring-emerald-200 text-emerald-700 text-xs font-medium">
                ✓ áno
              </span>
              <ResetRsvpButton guestId={guest.id} guestName={guest.name} />
            </span>
          ) : (
            <span className="inline-block px-2.5 py-0.5 rounded-full ring-1 ring-slate-200 text-slate-400 text-xs">
              nie
            </span>
          )}
        </td>

        {/* Akcie */}
        <td className="px-4 py-2.5 text-right">
          <div className="inline-flex items-center gap-1">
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
              className={`w-8 h-8 flex items-center justify-center rounded-full text-base leading-none transition-all ${
                isChild
                  ? "bg-amber-100 hover:bg-amber-200"
                  : "grayscale opacity-40 hover:opacity-100 hover:grayscale-0 hover:bg-brand-50"
              }`}
            >
              <span aria-hidden="true">🧒</span>
            </button>
            <button
              type="button"
              data-row-action
              onClick={() => setDetailOpen(true)}
              className="hidden md:inline-flex px-3 py-1.5 rounded-full bg-brand-50 text-brand-700 text-xs font-medium hover:bg-brand-100 transition-colors"
            >
              Detail
            </button>
            <button
              type="button"
              data-row-action
              onClick={() => setDeleteOpen(true)}
              aria-label={`Vymazať hosťa ${guest.name}`}
              title="Vymazať"
              className="w-8 h-8 flex items-center justify-center rounded-full text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-colors"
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
