"use client";

import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";

import { updateGuest, type UpdateGuestInput } from "@/app/actions/guests";
import { intoleranceLabel } from "@/app/lib/rsvp-form";
import type { Guest, Invitation } from "@/db/schema";

import CategorySelect from "./CategorySelect";
import InvitationSelect from "./InvitationSelect";
import { useIsClient } from "./useIsClient";

type Props = {
  guest: Guest;
  invitations: Invitation[];
  open: boolean;
  onClose: () => void;
};

/**
 * Modálne okno s detailom hosťa.
 *
 * Editovateľné polia:
 *   • Meno (name)
 *   • Pozvánka (invitationId — cez dropdown „Meno rodiny")
 *   • Dieťa (isChild)
 *
 * Všetky ostatné polia sú iba na čítanie (nastavuje ich hosť pri RSVP).
 *
 * POZN: „pozvánka doručená" už NIE JE per-guest (od migrácie 0008) —
 * je vlastnosťou pozvánky. Toggling nájdeš v /invitations na karte.
 */
export default function GuestDetailModal({
  guest,
  invitations,
  open,
  onClose,
}: Props) {
  const [name, setName] = useState(guest.name);
  const [invitationId, setInvitationId] = useState(guest.invitationId);
  const [isChild, setIsChild] = useState(guest.isChild);
  const [categoryIds, setCategoryIds] = useState<number[]>(guest.categoryIds);

  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  // Portal potrebuje `document.body`, ktorý pri SSR neexistuje.
  // `useIsClient` (nad useSyncExternalStore) vráti false na serveri /
  // pri prvom rendri po hydratácii, true po klient-render kole.
  // Nahrádza starý pattern `useState(false) + useEffect(setMounted(true))`,
  // ktorý ESLint pravidlo `react-hooks/set-state-in-effect` odmieta.
  const isClient = useIsClient();

  // Reset formulára pri každom otvorení (alebo zmene referencie hosťa)
  // — používame React „prev" pattern namiesto useEffect + setState,
  // aby sme sa vyhli `react-hooks/set-state-in-effect` warningu a
  // synchrónne kaskádovali stav v jedinom rendri (rovnaký prístup
  // ako v GuestRow.tsx / SortableGuestsTable.tsx).
  //
  // Identity kľúč = open ? guest : null → resetneme pri prechode do
  // otvoreného stavu, aj keď sa referencia `guest` zmení počas otvoreného
  // modalu (napr. router.refresh() nahradí guest object).
  const openGuest = open ? guest : null;
  const [prevOpenGuest, setPrevOpenGuest] = useState<Guest | null>(openGuest);
  if (prevOpenGuest !== openGuest) {
    setPrevOpenGuest(openGuest);
    if (openGuest) {
      setName(openGuest.name);
      setInvitationId(openGuest.invitationId);
      setIsChild(openGuest.isChild);
      setCategoryIds(openGuest.categoryIds);
      setError(null);
    }
  }

  // Zatvorenie klávesou Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Zamedzí scrollovaniu pozadia, keď je modal otvorený
  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, [open]);

  if (!open || !isClient) return null;

  const dirty =
    name !== guest.name ||
    invitationId !== guest.invitationId ||
    isChild !== guest.isChild ||
    [...categoryIds].sort().join() !== [...guest.categoryIds].sort().join();

  function handleSave() {
    setError(null);

    // Ostatné polia posielame nezmenené — aby sa v DB nič nestratilo.
    const payload: UpdateGuestInput = {
      invitationId,
      name,
      attendance: guest.attendance,
      accommodation: guest.accommodation,
      intolerances: guest.intolerances,
      dietNote: guest.dietNote,
      song: guest.song,
      message: guest.message,
      submitted: guest.submitted,
      submittedAt: guest.submittedAt ? guest.submittedAt.toISOString() : null,
      categoryIds,
      isChild,
    };

    startTransition(async () => {
      try {
        await updateGuest(guest.id, payload);
        // 1) Zavri modal
        onClose();
        // 2) Prinúť Next.js re-fetchnúť server komponent (page.tsx),
        //    ktorý načíta čerstvé dáta a pošle ich cez props dolu do
        //    SortableGuestsTable → GuestRow (kde sa syncne local state).
        router.refresh();
      } catch (e) {
        console.error(e);
        setError(e instanceof Error ? e.message : "Chyba pri ukladaní");
      }
    });
  }

  // Renderujeme cez createPortal do document.body, aby modálny <div>
  // nebol vnorený vo <table>/<tbody> (nevalidný HTML → hydration error).
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-modal-title"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl shadow-brand-900/20 border border-brand-100">
        {/* Header */}
        <div className="sticky top-0 flex items-center justify-between gap-4 px-6 py-4 bg-white border-b border-brand-100">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-slate-400">
              Hosť · ID {guest.id}
            </p>
            <h2
              id="guest-modal-title"
              className="font-serif text-2xl text-brand-900"
            >
              {guest.name || "Bez mena"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 text-xl"
            aria-label="Zavrieť"
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-6 space-y-6">
          {/* ── Editovateľné polia ────────────────────────────────── */}
          <section className="space-y-4">
            <h3 className="text-xs uppercase tracking-widest text-brand-600 font-semibold">
              Úprava
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Meno">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputCls}
                />
              </Field>

              <Field label="Pozvánka">
                <InvitationSelect
                  value={invitationId}
                  onChange={setInvitationId}
                  invitations={invitations}
                  className={inputCls}
                />
              </Field>
            </div>

            <Field label="Kategórie (aj viac naraz)">
              <CategorySelect value={categoryIds} onChange={setCategoryIds} />
            </Field>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={isChild}
                onChange={(e) => setIsChild(e.target.checked)}
                className="w-4 h-4 accent-amber-500"
              />
              <span className="text-sm text-slate-700">Dieťa 🧒</span>
            </label>

            <p className="text-xs text-slate-500 leading-relaxed">
              💡 Príznak <strong>&bdquo;pozvánka doručená&ldquo;</strong>{" "}
              nájdeš pri{" "}
              <a
                href={`/invitations?highlight=${encodeURIComponent(guest.invitationId)}`}
                className="underline underline-offset-2 text-brand-700 hover:text-brand-900"
              >
                detaile pozvánky
              </a>{" "}
              — patrí k pozvánke ako celku, nie k jednotlivému hosťovi.
            </p>
          </section>

          {/* ── Read-only polia (RSVP od hosťa) ───────────────────── */}
          <section className="space-y-4 pt-4 border-t border-brand-100">
            <h3 className="text-xs uppercase tracking-widest text-slate-500 font-semibold">
              Odpoveď od hosťa · iba na čítanie
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ReadOnlyField label="Účasť" value={guest.attendance} />
              <ReadOnlyField
                label="Ubytovanie"
                value={guest.accommodation ?? "—"}
              />
            </div>

            <ReadOnlyField
              label="Intolerancie"
              value={
                guest.intolerances.length > 0
                  ? guest.intolerances.map(intoleranceLabel).join(", ")
                  : "—"
              }
            />

            <ReadOnlyField
              label="Diétna poznámka"
              value={guest.dietNote || "—"}
              multiline
            />

            <ReadOnlyField label="Pieseň" value={guest.song || "—"} />

            <ReadOnlyField
              label="Odkaz pre mladomanželov"
              value={guest.message || "—"}
              multiline
            />

            {/* Odpovede na vlastné otázky z formulára (/editor/potvrdenie) */}
            {Object.entries(guest.customAnswers ?? {}).map(([id, answer]) => (
              <ReadOnlyField
                key={id}
                label={answer.label}
                value={Array.isArray(answer.value) ? answer.value.join(", ") : answer.value}
                multiline
              />
            ))}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ReadOnlyField
                label="Potvrdené"
                value={guest.submitted ? "áno" : "nie"}
              />
              <ReadOnlyField
                label="Odoslané o"
                value={
                  guest.submittedAt
                    ? new Date(guest.submittedAt).toLocaleString("sk-SK")
                    : "—"
                }
              />
            </div>

            <div className="text-xs text-slate-400">
              Naposledy editované:{" "}
              {guest.editedAt
                ? new Date(guest.editedAt).toLocaleString("sk-SK")
                : "—"}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 flex items-center justify-between gap-3 px-6 py-4 bg-brand-50 border-t border-brand-100">
          <div className="text-xs">
            {error && <span className="text-red-600">{error}</span>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-brand-200 text-slate-700 text-sm hover:bg-slate-100"
            >
              Zavrieť
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isPending || !dirty}
              className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isPending ? "Ukladám…" : "Uložiť"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ── Helpers ─────────────────────────────────────────────────────────── */

const inputCls =
  "w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
        {label}
      </span>
      {children}
    </label>
  );
}

function ReadOnlyField({
  label,
  value,
  multiline = false,
}: {
  label: string;
  value: string;
  multiline?: boolean;
}) {
  return (
    <div className="block">
      <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
        {label}
      </span>
      <div
        className={`w-full px-3 py-2 rounded-lg bg-brand-50 border border-slate-100 text-sm text-slate-700 ${
          multiline ? "whitespace-pre-wrap min-h-[2.5rem]" : "truncate"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
