"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import type {
  AccommodationStatus,
  AttendanceStatus,
} from "@/db/schema";

// V UI je stav "ešte som nekliklo" reprezentovaný ako null –
// preto rozšírime enum-typy zo schémy o null.
// V DB je "pending" default pre attendance, ale form to modeluje
// samostatnou prázdnou hodnotou (kým user nezvolí yes/no/unsure).
type Attendance = Exclude<AttendanceStatus, "pending"> | null;
type Accommodation = AccommodationStatus | null;

type MemberAnswers = {
  attendance: Attendance;
  intolerances: string[];
  dietNote: string;
  accommodation: Accommodation;
  song: string;
  message: string;
};

const INTOLERANCE_OPTIONS = [
  { id: "gluten", label: "Bez lepku" },
  { id: "lactose", label: "Bez laktózy" },
  { id: "nuts", label: "Bez orechov" },
  { id: "eggs", label: "Bez vajec" },
  { id: "fish", label: "Bez rýb a morských plodov" },
  { id: "pork", label: "Bez bravčového" },
  { id: "vegetarian", label: "Vegetariánske" },
  { id: "vegan", label: "Vegánske" },
];

// TODO: nahradiť skutočným fetchom podľa zadaného kódu / hosťa
const MOCK_FAMILY_MEMBERS = [
  { id: "self", name: "Ja" },
  { id: "partner", name: "Partner / partnerka" },
  { id: "child-1", name: "Dieťa 1" },
  { id: "child-2", name: "Dieťa 2" },
];

const EMPTY_ANSWERS: MemberAnswers = {
  attendance: null,
  intolerances: [],
  dietNote: "",
  accommodation: null,
  song: "",
  message: "",
};

export default function RsvpForm({ inviteCode }: { inviteCode?: string } = {}) {
  const [selectedMembers, setSelectedMembers] = useState<string[]>(["self"]);
  const [answers, setAnswers] = useState<Record<string, MemberAnswers>>({
    self: { ...EMPTY_ANSWERS },
  });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  function toggleMember(id: string) {
    setSelectedMembers((prev) => {
      if (prev.includes(id)) {
        return prev.filter((m) => m !== id);
      }
      // zabezpečíme, že existuje záznam odpovedí pre nového člena
      setAnswers((a) => (a[id] ? a : { ...a, [id]: { ...EMPTY_ANSWERS } }));
      return [...prev, id];
    });
  }

  function updateAnswer<K extends keyof MemberAnswers>(
    memberId: string,
    key: K,
    value: MemberAnswers[K],
  ) {
    setAnswers((prev) => ({
      ...prev,
      [memberId]: {
        ...(prev[memberId] ?? EMPTY_ANSWERS),
        [key]: value,
      },
    }));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);

    const responses = selectedMembers.map((id) => ({
      memberId: id,
      name: MOCK_FAMILY_MEMBERS.find((m) => m.id === id)?.name ?? id,
      ...(answers[id] ?? EMPTY_ANSWERS),
    }));

    try {
      const res = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteCode: inviteCode ?? "MN2026",
          responses,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(data.error ?? "Nepodarilo sa odoslať potvrdenie.");
      }
      setSubmitted(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Nastala neznáma chyba.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const canSubmit =
    selectedMembers.length > 0 &&
    selectedMembers.every((id) => answers[id]?.attendance !== null);

  if (submitted) {
    return (
      <div className="p-8 rounded-2xl bg-white border border-sky-100 shadow-sm text-center">
        <p className="font-serif text-3xl text-sky-800 mb-3">Ďakujeme ❀</p>
        <p className="text-slate-700">
          Vaše odpovede sme zaznamenali. Tešíme sa na Vás!
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Výber členov rodiny */}
      <section className="p-8 rounded-2xl bg-white border border-sky-100 shadow-sm">
        <h2 className="font-serif text-2xl text-sky-800 mb-1">
          Za koho vypĺňate?
        </h2>
        <p className="text-sm text-slate-500 mb-4">
          Označte všetkých, za ktorých chcete potvrdiť účasť. Pre každého sa
          zobrazí samostatný formulár.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {MOCK_FAMILY_MEMBERS.map((m) => {
            const checked = selectedMembers.includes(m.id);
            return (
              <label
                key={m.id}
                className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                  checked
                    ? "border-sky-400 bg-sky-100"
                    : "border-sky-100 bg-sky-50/40 hover:bg-sky-50"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleMember(m.id)}
                  className="w-5 h-5 accent-sky-500"
                />
                <span
                  className={
                    checked
                      ? "text-sky-800 font-medium"
                      : "text-slate-700"
                  }
                >
                  {m.name}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Formulár pre každého vybraného člena */}
      {selectedMembers.length === 0 && (
        <p className="text-center text-slate-500 italic">
          Vyberte prosím aspoň jednu osobu.
        </p>
      )}

      {selectedMembers.map((id) => {
        const member = MOCK_FAMILY_MEMBERS.find((m) => m.id === id);
        if (!member) return null;
        const a = answers[id] ?? EMPTY_ANSWERS;

        return (
          <section
            key={id}
            className="p-8 rounded-2xl bg-white border border-sky-100 shadow-sm space-y-8"
          >
            <div className="flex items-center gap-3 pb-2 border-b border-sky-100">
              <span className="w-10 h-10 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center font-serif text-lg">
                {member.name.charAt(0).toUpperCase()}
              </span>
              <h3 className="font-serif text-2xl text-sky-800">
                {member.name}
              </h3>
            </div>

            {/* Účasť */}
            <Field label="Účasť" required>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <RadioCard
                  name={`attendance-${id}`}
                  checked={a.attendance === "yes"}
                  onChange={() => updateAnswer(id, "attendance", "yes")}
                  label="Áno, prídem"
                  emoji="🥂"
                />
                <RadioCard
                  name={`attendance-${id}`}
                  checked={a.attendance === "no"}
                  onChange={() => updateAnswer(id, "attendance", "no")}
                  label="Nemôžem prísť"
                  emoji="💌"
                />
                <RadioCard
                  name={`attendance-${id}`}
                  checked={a.attendance === "unsure"}
                  onChange={() => updateAnswer(id, "attendance", "unsure")}
                  label="Ešte neviem"
                  emoji="🤔"
                />
              </div>
            </Field>

            {/* Intolerancie */}
            <Field
              label="Alergie a intolerancie"
              hint="Vyberte zo zoznamu — môžete označiť viac možností."
            >
              <MultiSelect
                options={INTOLERANCE_OPTIONS}
                selected={a.intolerances}
                onChange={(next) => updateAnswer(id, "intolerances", next)}
                placeholder="Žiadne obmedzenia"
              />
            </Field>

            {/* Ďalšie poznámky k jedlu */}
            <Field
              label="Iné poznámky k jedlu"
              hint="Napr. konkrétna alergia, ktorá nie je v zozname, detské menu…"
            >
              <textarea
                value={a.dietNote}
                onChange={(e) => updateAnswer(id, "dietNote", e.target.value)}
                rows={2}
                placeholder="Nechajte prázdne, ak nič ďalšie"
                className="w-full px-4 py-3 rounded-xl border border-sky-200 bg-sky-50/50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400 focus:border-sky-400 resize-none"
              />
            </Field>

            {/* Ubytovanie */}
            <Field label="Záujem o ubytovanie">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <RadioCard
                  name={`accommodation-${id}`}
                  checked={a.accommodation === "yes"}
                  onChange={() => updateAnswer(id, "accommodation", "yes")}
                  label="Áno, prosím"
                  emoji="🛏️"
                />
                <RadioCard
                  name={`accommodation-${id}`}
                  checked={a.accommodation === "no"}
                  onChange={() => updateAnswer(id, "accommodation", "no")}
                  label="Nie, ďakujem"
                  emoji="🏡"
                />
                <RadioCard
                  name={`accommodation-${id}`}
                  checked={a.accommodation === "unsure"}
                  onChange={() => updateAnswer(id, "accommodation", "unsure")}
                  label="Ešte neviem"
                  emoji="🤔"
                />
              </div>
            </Field>

            {/* Pieseň */}
            <Field
              label="Pieseň na želanie"
              hint="Ktorá pesnička ho/ju dostane na parket?"
            >
              <input
                type="text"
                value={a.song}
                onChange={(e) => updateAnswer(id, "song", e.target.value)}
                placeholder="napr. ABBA — Dancing Queen"
                className="w-full px-4 py-3 rounded-xl border border-sky-200 bg-sky-50/50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400 focus:border-sky-400"
              />
            </Field>

            {/* Poznámka */}
            <Field label="Poznámka / odkaz" hint="Nepovinné ❀">
              <textarea
                value={a.message}
                onChange={(e) => updateAnswer(id, "message", e.target.value)}
                rows={3}
                placeholder="Priania, poznámky pre nás…"
                className="w-full px-4 py-3 rounded-xl border border-sky-200 bg-sky-50/50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400 focus:border-sky-400 resize-none"
              />
            </Field>
          </section>
        );
      })}

      {submitError && (
        <p className="text-center text-sm text-rose-600">{submitError}</p>
      )}

      <button
        type="submit"
        disabled={!canSubmit || submitting}
        className="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-white uppercase tracking-widest text-sm transition-colors"
      >
        {submitting ? "Odosielam…" : "Odoslať potvrdenie"}
      </button>
    </form>
  );
}

/* ---------- pomocné komponenty ---------- */

function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="block font-serif text-xl text-sky-800 mb-1">
        {label} {required && <span className="text-sky-400">*</span>}
      </label>
      {hint ? (
        <p className="text-sm text-slate-500 mb-3">{hint}</p>
      ) : (
        <div className="mb-3" />
      )}
      {children}
    </div>
  );
}

function RadioCard({
  name,
  checked,
  onChange,
  label,
  emoji,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  label: string;
  emoji: string;
}) {
  return (
    <label
      className={`flex flex-col items-center justify-center gap-1 p-4 rounded-xl border cursor-pointer transition-all text-center ${
        checked
          ? "border-sky-400 bg-sky-100 shadow-sm"
          : "border-sky-100 bg-sky-50/40 hover:bg-sky-50"
      }`}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="sr-only"
      />
      <span className="text-2xl">{emoji}</span>
      <span
        className={`text-sm ${checked ? "text-sky-800 font-medium" : "text-slate-600"}`}
      >
        {label}
      </span>
    </label>
  );
}

function MultiSelect({
  options,
  selected,
  onChange,
  placeholder,
}: {
  options: { id: string; label: string }[];
  selected: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  function toggle(id: string) {
    if (selected.includes(id)) {
      onChange(selected.filter((s) => s !== id));
    } else {
      onChange([...selected, id]);
    }
  }

  const selectedLabels = options
    .filter((o) => selected.includes(o.id))
    .map((o) => o.label);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-sky-200 bg-sky-50/50 text-left text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400 focus:border-sky-400"
      >
        <span className="flex-1 flex flex-wrap gap-1.5 min-w-0">
          {selectedLabels.length === 0 ? (
            <span className="text-slate-400">{placeholder}</span>
          ) : (
            selectedLabels.map((l) => (
              <span
                key={l}
                className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 text-sm border border-sky-200"
              >
                {l}
              </span>
            ))
          )}
        </span>
        <span
          className={`text-sky-500 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        >
          ▾
        </span>
      </button>

      {open && (
        <div className="absolute z-20 mt-2 w-full rounded-xl border border-sky-200 bg-white shadow-lg overflow-hidden">
          <ul className="max-h-64 overflow-auto py-1">
            {options.map((opt) => {
              const checked = selected.includes(opt.id);
              return (
                <li key={opt.id}>
                  <label
                    className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors ${
                      checked ? "bg-sky-50" : "hover:bg-sky-50/60"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(opt.id)}
                      className="w-4 h-4 accent-sky-500"
                    />
                    <span
                      className={
                        checked ? "text-sky-800 font-medium" : "text-slate-700"
                      }
                    >
                      {opt.label}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
