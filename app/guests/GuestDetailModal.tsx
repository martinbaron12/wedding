"use client";

import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";

import { updateGuest, type UpdateGuestInput } from "@/app/actions/guests";
import { intoleranceLabel, type FormField } from "@/app/lib/rsvp-form";
import type { Guest, Invitation } from "@/db/schema";

import CategorySelect from "./CategorySelect";
import InvitationSelect from "./InvitationSelect";
import { useRsvpFields } from "./RsvpFieldsContext";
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
      <div className="relative w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden bg-white rounded-3xl shadow-2xl shadow-brand-900/20 border border-brand-100">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-4 px-6 py-4 bg-white border-b border-brand-100">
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

        {/* Body — scrolluje len stred, hlavička a pätička ostávajú */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-6 space-y-6">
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
              Odpoveď z formulára · iba na čítanie
            </h3>

            <RsvpAnswers guest={guest} />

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
        <div className="shrink-0 flex items-center justify-between gap-3 px-6 py-4 bg-brand-50 border-t border-brand-100">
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

/* ── Odpovede z RSVP formulára ───────────────────────────────────────── */

const ATTENDANCE_TEXT: Record<Guest["attendance"], string> = {
  yes: "✅ Príde",
  no: "❌ Nepríde",
  unsure: "🤔 Ešte nevie",
  pending: "⏳ Bez odpovede",
};

type Answer = { key: string; label: string; value: string; multiline?: boolean };

const isFilled = (v: string) => v.trim() !== "";

/** Hodnota vstavaného poľa formulára pre hosťa ("" = nevyplnené). */
function builtinValue(guest: Guest, kind: FormField["kind"]): string {
  switch (kind) {
    case "attendance":
      return ATTENDANCE_TEXT[guest.attendance];
    case "intolerances":
      return guest.intolerances.map(intoleranceLabel).join(", ");
    case "dietNote":
      return guest.dietNote;
    case "song":
      return guest.song;
    case "message":
      return guest.message;
    default:
      return "";
  }
}

const BUILTIN_FALLBACK_LABELS: Record<string, string> = {
  intolerances: "Alergie",
  dietNote: "Poznámka k jedlu",
  song: "Pieseň",
  message: "Odkaz pre vás",
};

/**
 * Odpovede presne podľa formulára tejto svadby (/editor/potvrdenie):
 * v poradí a s textami otázok, ktoré mladomanželia nastavili. Polia,
 * ktoré sa nepýtajú, sa neukazujú. Ak hosť niečo vyplnil v otázke, ktorá
 * je medzitým skrytá alebo zmazaná, ukáže sa to zvlášť ako „staršie".
 */
function RsvpAnswers({ guest }: { guest: Guest }) {
  const fields = useRsvpFields();
  const custom = guest.customAnswers ?? {};
  const customText = (id: string) => {
    const v = custom[id]?.value;
    return Array.isArray(v) ? v.join(", ") : (v ?? "");
  };

  const current: Answer[] = [];
  const used = new Set<string>();
  for (const f of fields ?? []) {
    if (f.hidden) continue;
    const key = f.kind === "custom" ? f.id : f.kind;
    used.add(key);
    current.push({
      key,
      label: f.label || BUILTIN_FALLBACK_LABELS[f.kind] || "Otázka",
      value: f.kind === "custom" ? customText(f.id) : builtinValue(guest, f.kind),
      multiline: f.kind === "dietNote" || f.kind === "message" || f.input === "textarea",
    });
  }

  // Vyplnené dáta mimo aktuálneho formulára (skrytá/zmazaná otázka, staré polia).
  const older: Answer[] = [];
  if (fields === null) used.add("attendance");
  for (const kind of ["intolerances", "dietNote", "song", "message"] as const) {
    const v = builtinValue(guest, kind);
    if (!used.has(kind) && isFilled(v)) older.push({ key: kind, label: BUILTIN_FALLBACK_LABELS[kind], value: v, multiline: true });
  }
  for (const [id, a] of Object.entries(custom)) {
    const v = customText(id);
    if (!used.has(id) && isFilled(v)) older.push({ key: id, label: a.label, value: v, multiline: true });
  }
  if (guest.accommodation) {
    older.push({ key: "accommodation", label: "Ubytovanie", value: { yes: "áno", no: "nie", unsure: "ešte nevie" }[guest.accommodation] });
  }
  if (fields === null) current.unshift({ key: "attendance", label: "Účasť", value: ATTENDANCE_TEXT[guest.attendance] });

  return (
    <>
      {!guest.submitted && (
        <p className="text-sm text-slate-500">Hosť zatiaľ formulár neodoslal.</p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {current.map((a) => (
          <div key={a.key} className={a.multiline ? "md:col-span-2" : ""}>
            <ReadOnlyField label={a.label} value={isFilled(a.value) ? a.value : "—"} multiline={a.multiline} />
          </div>
        ))}
      </div>
      {older.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-dashed border-slate-200 p-3">
          <p className="text-[11px] uppercase tracking-wider text-slate-400">Staršie odpovede · otázka už nie je vo formulári</p>
          {older.map((a) => (
            <ReadOnlyField key={a.key} label={a.label} value={a.value} multiline={a.multiline} />
          ))}
        </div>
      )}
    </>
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
