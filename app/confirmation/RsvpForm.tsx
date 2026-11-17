"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { submitRsvp, type RsvpGuest, type RsvpInvitation } from "@/app/actions/rsvp";
import {
  intoleranceLabel,
  isFieldVisible,
  type FormField,
  type RsvpFormContent,
} from "@/app/lib/rsvp-form";
import type { AttendanceStatus } from "@/db/schema";

// V UI je stav "ešte som nekliklo" reprezentovaný ako null.
// Hosť volí iba yes/no — "pending" aj "unsure" z DB sa vo formulári
// zobrazia ako nevyplnené.
type Attendance = Extract<AttendanceStatus, "yes" | "no"> | null;

type MemberAnswers = {
  attendance: Attendance;
  intolerances: string[];
  dietNote: string;
  song: string;
  message: string;
  customAnswers: Record<string, string | string[]>;
};

const EMPTY_ANSWERS: MemberAnswers = {
  attendance: null,
  intolerances: [],
  dietNote: "",
  song: "",
  message: "",
  customAnswers: {},
};

/** Doterajšie odpovede hosťa z DB → stav formulára (na úpravu). */
function answersFromGuest(g: RsvpGuest): MemberAnswers {
  return {
    attendance: g.attendance === "yes" || g.attendance === "no" ? g.attendance : null,
    // Staré odpovede sú uložené ako ID („gluten") — vo formulári sú texty.
    intolerances: g.intolerances.map(intoleranceLabel),
    dietNote: g.dietNote,
    song: g.song,
    message: g.message,
    customAnswers: g.customAnswers,
  };
}

/** Je povinné pole nevyplnené? */
function isMissing(field: FormField, a: MemberAnswers): boolean {
  if (!field.required || !isFieldVisible(field, a.attendance)) return false;
  switch (field.kind) {
    case "attendance":
      return a.attendance == null;
    case "intolerances":
      return a.intolerances.length === 0;
    case "dietNote":
    case "song":
    case "message":
      return !a[field.kind].trim();
    case "custom": {
      const v = a.customAnswers[field.id];
      return Array.isArray(v) ? v.length === 0 : !v?.trim();
    }
  }
}

const inputClass =
  "w-full min-w-0 px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl border-2 border-brand-100 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-brand-400";

export default function RsvpForm({
  invitation,
  form,
  preview = false,
}: {
  invitation: RsvpInvitation;
  /** Nastavenie z /editor/potvrdenie. */
  form: RsvpFormContent;
  /** Náhľad v editore — nič sa neodosiela. */
  preview?: boolean;
}) {
  const members = invitation.guests;
  // Predvolene vypĺňa za všetkých z pozvánky; kto nechce, odznačí.
  const [selectedMembers, setSelectedMembers] = useState<number[]>(() =>
    members.map((m) => m.id),
  );
  // Aby sa celý formulár zmestil na obrazovku, zobrazuje sa vždy iba
  // jeden človek — medzi vybranými sa prepína záložkami.
  const [activeId, setActiveId] = useState<number>(() => members[0].id);
  const [answers, setAnswers] = useState<Record<number, MemberAnswers>>(() =>
    Object.fromEntries(members.map((m) => [m.id, answersFromGuest(m)])),
  );
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  function toggleMember(id: number) {
    if (selectedMembers.includes(id)) {
      // Aspoň za jedného človeka sa vypĺňať musí.
      if (selectedMembers.length === 1) return;
      const rest = selectedMembers.filter((m) => m !== id);
      setSelectedMembers(rest);
      if (activeId === id) setActiveId(rest[0]);
    } else {
      // zabezpečíme, že existuje záznam odpovedí pre nového člena
      setAnswers((a) => (a[id] ? a : { ...a, [id]: { ...EMPTY_ANSWERS } }));
      setSelectedMembers([...selectedMembers, id]);
      setActiveId(id);
    }
  }

  /** Klik na meno: vybraného zobrazí, nevybraného pridá a zobrazí. */
  function openMember(id: number) {
    if (selectedMembers.includes(id)) setActiveId(id);
    else toggleMember(id);
  }

  function updateAnswer<K extends keyof MemberAnswers>(
    memberId: number,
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

  function updateCustom(memberId: number, fieldId: string, value: string | string[]) {
    setAnswers((prev) => {
      const current = prev[memberId] ?? EMPTY_ANSWERS;
      return {
        ...prev,
        [memberId]: { ...current, customAnswers: { ...current.customAnswers, [fieldId]: value } },
      };
    });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (preview) return;
    setSubmitError(null);

    for (const id of selectedMembers) {
      const a = answers[id] ?? EMPTY_ANSWERS;
      const missing = form.fields.find((f) => isMissing(f, a));
      if (missing) {
        setActiveId(id);
        setSubmitError(
          missing.kind === "attendance"
            ? "Vyberte prosím účasť pre každú osobu."
            : `Vyplňte prosím pole „${missing.label}“.`,
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const responses = selectedMembers.map((id) => {
        const a = answers[id] ?? EMPTY_ANSWERS;
        return { guestId: id, ...a, attendance: a.attendance! };
      });
      await submitRsvp(invitation.inviteCode, responses);
      setSubmitted(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Nastala neznáma chyba.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) return <ThankYou thanks={form.thanks} />;

  const active = members.find((m) => m.id === activeId) ?? members[0];
  const a = answers[active.id] ?? EMPTY_ANSWERS;
  const id = active.id;
  const visibleFields = form.fields.filter((f) => isFieldVisible(f, a.attendance));

  function renderField(f: FormField) {
    switch (f.kind) {
      case "attendance":
        return (
          <div className="grid grid-cols-2 gap-3">
            <RadioCard
              name={`attendance-${id}`}
              checked={a.attendance === "yes"}
              onChange={() => updateAnswer(id, "attendance", "yes")}
              label={f.yesLabel}
              emoji={f.yesEmoji}
            />
            <RadioCard
              name={`attendance-${id}`}
              checked={a.attendance === "no"}
              onChange={() => updateAnswer(id, "attendance", "no")}
              label={f.noLabel}
              emoji={f.noEmoji}
            />
          </div>
        );
      case "intolerances":
        return (
          <MultiSelect
            options={f.options.map((o) => ({ id: o, label: o }))}
            selected={a.intolerances}
            onChange={(next) => updateAnswer(id, "intolerances", next)}
            placeholder={f.placeholder}
          />
        );
      case "dietNote":
      case "song":
      case "message": {
        const kind = f.kind;
        return (
          <input
            type="text"
            value={a[kind]}
            onChange={(e) => updateAnswer(id, kind, e.target.value)}
            placeholder={f.placeholder}
            className={inputClass}
          />
        );
      }
      case "custom": {
        const value = a.customAnswers[f.id];
        const str = typeof value === "string" ? value : "";
        switch (f.input) {
          case "textarea":
            return (
              <textarea
                value={str}
                rows={2}
                onChange={(e) => updateCustom(id, f.id, e.target.value)}
                placeholder={f.placeholder}
                className={`${inputClass} resize-none`}
              />
            );
          case "select":
            return (
              <select
                value={str}
                onChange={(e) => updateCustom(id, f.id, e.target.value)}
                className={`${inputClass} ${str ? "" : "text-slate-400"}`}
              >
                <option value="">{f.placeholder || "Vyberte…"}</option>
                {f.options.map((o) => (
                  <option key={o} value={o} className="text-slate-800">
                    {o}
                  </option>
                ))}
              </select>
            );
          case "multiselect":
            return (
              <MultiSelect
                options={f.options.map((o) => ({ id: o, label: o }))}
                selected={Array.isArray(value) ? value : []}
                onChange={(next) => updateCustom(id, f.id, next)}
                placeholder={f.placeholder || "Vyberte…"}
              />
            );
          case "yesno":
            return (
              <div className="grid grid-cols-2 gap-2">
                {["Áno", "Nie"].map((opt) => (
                  <RadioCard
                    key={opt}
                    name={`${f.id}-${id}`}
                    checked={str === opt}
                    onChange={() => updateCustom(id, f.id, opt)}
                    label={opt}
                    emoji=""
                  />
                ))}
              </div>
            );
          default:
            return (
              <input
                type="text"
                value={str}
                onChange={(e) => updateCustom(id, f.id, e.target.value)}
                placeholder={f.placeholder}
                className={inputClass}
              />
            );
        }
      }
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="animate-fade-up p-4 sm:p-7 rounded-3xl bg-white/85 backdrop-blur border border-white shadow-lg shadow-brand-500/10 space-y-4 sm:space-y-5"
    >
      {/* Výber členov rodiny — pri pozvánke pre jedného človeka nemá zmysel */}
      {members.length > 1 ? (
        <div>
          <p className="text-sm text-slate-500 mb-2">{form.pickerLabel}</p>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => {
              const checked = selectedMembers.includes(m.id);
              const isActive = checked && m.id === active.id;
              const isLast = checked && selectedMembers.length === 1;
              const done = checked && answers[m.id]?.attendance != null;
              return (
                <div
                  key={m.id}
                  className={`flex items-center gap-2 pl-3 pr-4 py-1.5 rounded-full border-2 transition-colors ${
                    isActive
                      ? "border-brand-500 bg-brand-100"
                      : checked
                        ? "border-brand-200 bg-white hover:bg-brand-50"
                        : "border-slate-200 bg-white/60 hover:bg-brand-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={isLast}
                    title={isLast ? "Vypĺňať treba aspoň za jedného človeka" : undefined}
                    onChange={() => toggleMember(m.id)}
                    aria-label={`Vypĺňať za ${m.name}`}
                    className="w-4 h-4 accent-brand-500 disabled:cursor-not-allowed"
                  />
                  <button
                    type="button"
                    onClick={() => openMember(m.id)}
                    className={`text-sm ${
                      isActive
                        ? "text-brand-800 font-medium"
                        : checked
                          ? "text-slate-700"
                          : "text-slate-400 line-through"
                    }`}
                  >
                    {m.name}
                  </button>
                  {done && <span className="text-xs text-emerald-600">✓</span>}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <p className="font-serif text-xl sm:text-2xl text-brand-900 text-center">{active.name}</p>
      )}

      {/* Polia v poradí z editora; dva stĺpce aj na mobile, aby sa
          celý formulár zmestil na obrazovku. */}
      <div className="grid grid-cols-2 gap-x-3 sm:gap-x-4 gap-y-4 sm:gap-y-5">
        {visibleFields.map((f) => (
          <div key={f.id} className={f.width === "full" ? "col-span-2" : "col-span-1"}>
            <Field
              label={
                f.kind === "attendance" && members.length > 1 ? `${f.label} — ${active.name}` : f.label
              }
              required={f.required}
            >
              {renderField(f)}
            </Field>
          </div>
        ))}
      </div>

      {submitError && (
        <p className="text-center text-sm text-rose-600">{submitError}</p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full py-3 sm:py-3.5 rounded-full bg-brand-600 hover:bg-brand-700 hover:-translate-y-0.5 hover:shadow-xl active:scale-95 disabled:bg-slate-300 disabled:shadow-none disabled:translate-y-0 disabled:cursor-not-allowed text-white uppercase tracking-widest text-sm font-semibold shadow-lg shadow-brand-600/30 transition-all"
      >
        {submitting ? "Odosielam…" : form.submitLabel}
      </button>

      <p className="text-center text-[11px] text-slate-400 leading-relaxed">
        Odpovede uvidia iba organizátori svadby.{" "}
        <Link href="/ochrana-osobnych-udajov" target="_blank" className="underline hover:text-brand-700">
          Ochrana osobných údajov
        </Link>
      </p>
    </form>
  );
}

/** Poďakovanie po odoslaní (aj náhľad v editore). */
export function ThankYou({ thanks }: { thanks: RsvpFormContent["thanks"] }) {
  return (
    <div className="animate-fade-up p-10 rounded-3xl bg-white/85 backdrop-blur border border-white shadow-lg shadow-brand-500/10 text-center">
      <p className="font-serif text-5xl text-brand-800 mb-3">{thanks.title}</p>
      <p className="text-slate-700">{thanks.text}</p>
      {thanks.button && (
        <Link
          href="/"
          className="mt-8 inline-flex items-center gap-1.5 px-8 py-3.5 rounded-full bg-brand-600 hover:bg-brand-700 hover:-translate-y-0.5 hover:shadow-xl active:scale-95 text-white uppercase tracking-widest text-sm font-semibold shadow-lg shadow-brand-600/30 transition-all"
        >
          {thanks.button}
        </Link>
      )}
    </div>
  );
}

/* ---------- pomocné komponenty ---------- */

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="block font-serif text-base sm:text-lg text-brand-800 mb-1 sm:mb-2">
        {label} {required && <span className="text-brand-400">*</span>}
      </label>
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
      className={`flex items-center justify-center gap-2 px-3 py-2.5 sm:py-3 rounded-2xl border-2 cursor-pointer transition-all text-center ${
        checked
          ? "border-brand-500 bg-brand-100 shadow-md shadow-brand-500/15 -translate-y-0.5"
          : "border-brand-100 bg-white hover:bg-brand-50 hover:-translate-y-0.5"
      }`}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="sr-only"
      />
      {emoji && <span className="text-xl">{emoji}</span>}
      <span
        className={`text-sm ${checked ? "text-brand-800 font-medium" : "text-slate-600"}`}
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
        className="w-full flex items-center justify-between gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl border-2 border-brand-100 bg-white text-left text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-brand-400"
      >
        <span className="flex-1 flex flex-wrap gap-1.5 min-w-0">
          {selectedLabels.length === 0 ? (
            <span className="text-slate-400">{placeholder}</span>
          ) : (
            selectedLabels.map((l) => (
              <span
                key={l}
                className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-brand-100 text-brand-800 text-sm border border-brand-200"
              >
                {l}
              </span>
            ))
          )}
        </span>
        <span
          className={`text-brand-500 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        >
          ▾
        </span>
      </button>

      {open && (
        <div className="absolute z-20 mt-2 w-full min-w-56 rounded-xl border border-brand-200 bg-white shadow-lg overflow-hidden">
          <ul className="max-h-64 overflow-auto py-1">
            {options.map((opt) => {
              const checked = selected.includes(opt.id);
              return (
                <li key={opt.id}>
                  <label
                    className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors ${
                      checked ? "bg-brand-50" : "hover:bg-brand-50/60"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(opt.id)}
                      className="w-4 h-4 accent-brand-500"
                    />
                    <span
                      className={
                        checked ? "text-brand-800 font-medium" : "text-slate-700"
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
