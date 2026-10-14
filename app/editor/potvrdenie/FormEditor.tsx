"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { resetRsvpForm, saveRsvpForm } from "@/app/actions/rsvp-form";
import type { PreviewStep } from "@/app/confirmation/ConfirmationFlow";
import ConfirmDialog from "@/app/guests/ConfirmDialog";
import {
  BUILTIN_LABELS,
  CUSTOM_INPUT_LABELS,
  defaultForm,
  newCustomField,
  type FormField,
  type RsvpFormContent,
} from "@/app/lib/rsvp-form";

import {
  AreaField,
  Panel,
  Section,
  SelectField,
  TextField,
  iconButton,
  move,
  replaceAt,
} from "../ui";
import type { PreviewMessage } from "./nahlad/FormPreview";

const STEP_LABELS: Record<PreviewStep, string> = {
  code: "Zadanie kódu",
  form: "Formulár",
  thanks: "Poďakovanie",
};

const FORMAT_HINT = "Tip: *text* = zvýraznené (kurzíva vo farbe), **text** = tučné.";

export default function FormEditor({
  initialForm,
  hasSavedForm,
}: {
  initialForm: RsvpFormContent;
  hasSavedForm: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState(initialForm);
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(initialForm));
  const [isCustom, setIsCustom] = useState(hasSavedForm);
  const [step, setStep] = useState<PreviewStep>("form");
  const [device, setDevice] = useState<"mobile" | "desktop">("mobile");
  const [openId, setOpenId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const dirty = JSON.stringify(form) !== savedJson;

  // Náhľad (iframe) dostáva neuložené nastavenie cez postMessage.
  const sendPreview = useCallback(() => {
    const msg: PreviewMessage = { type: "rsvp-form-preview", form, step };
    iframeRef.current?.contentWindow?.postMessage(msg, window.location.origin);
  }, [form, step]);

  useEffect(() => {
    sendPreview();
  }, [sendPreview]);

  useEffect(() => {
    function onReady(e: MessageEvent) {
      if (e.origin === window.location.origin && e.data?.type === "rsvp-form-preview-ready") sendPreview();
    }
    window.addEventListener("message", onReady);
    return () => window.removeEventListener("message", onReady);
  }, [sendPreview]);

  // Upozornenie pri odchode s neuloženými zmenami.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function update(patch: Partial<RsvpFormContent>) {
    setForm((f) => ({ ...f, ...patch }));
    setMessage(null);
  }

  function setFields(update: (fields: FormField[]) => FormField[]) {
    setForm((f) => ({ ...f, fields: update(f.fields) }));
    setMessage(null);
  }

  function run(action: () => Promise<void>, okText: string, after: () => void) {
    setMessage(null);
    startTransition(async () => {
      try {
        await action();
        after();
        setMessage({ kind: "ok", text: okText });
        router.refresh();
      } catch (err) {
        console.error(err);
        setMessage({ kind: "error", text: err instanceof Error ? err.message : "Uloženie zlyhalo." });
      }
    });
  }

  function addQuestion() {
    const field = newCustomField();
    setFields((fields) => [...fields, field]);
    setOpenId(field.id);
    setStep("form");
  }

  const deleting = form.fields.find((f) => f.id === deleteId);

  return (
    <div>
      {/* Lišta s akciami */}
      <div className="sticky top-0 z-20 mb-6 flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-white/90 backdrop-blur border border-brand-100 shadow-lg shadow-brand-500/10">
        <div className="text-sm min-h-5 px-2">
          {message ? (
            <span className={message.kind === "ok" ? "text-emerald-700" : "text-rose-600"}>{message.text}</span>
          ) : dirty ? (
            <span className="text-amber-700">Máš neuložené zmeny.</span>
          ) : (
            <span className="text-slate-400">Všetko uložené.</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/confirmation"
            target="_blank"
            className="px-4 py-2 rounded-full border border-slate-200 bg-white text-slate-600 text-sm hover:bg-slate-50"
          >
            Zobraziť formulár ↗
          </Link>
          <button
            type="button"
            disabled={isPending || !isCustom}
            onClick={() => setConfirmReset(true)}
            className="px-4 py-2 rounded-full border border-slate-200 bg-white text-slate-600 text-sm hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Obnoviť pôvodný formulár
          </button>
          <button
            type="button"
            disabled={isPending || !dirty}
            onClick={() => {
              setForm(JSON.parse(savedJson));
              setMessage(null);
            }}
            className="px-4 py-2 rounded-full border border-brand-200 bg-white text-brand-700 text-sm hover:bg-brand-50 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Zahodiť zmeny
          </button>
          <button
            type="button"
            disabled={isPending || !dirty}
            onClick={() =>
              run(() => saveRsvpForm(form), "Uložené — formulár je aktualizovaný.", () => {
                setSavedJson(JSON.stringify(form));
                setIsCustom(true);
              })
            }
            className="px-6 py-2 rounded-full bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-md shadow-brand-600/30 disabled:bg-slate-300 disabled:shadow-none disabled:cursor-not-allowed"
          >
            {isPending ? "Ukladám…" : "Uložiť"}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(380px,460px)_1fr] gap-6 items-start">
        {/* Ľavý panel — pri úprave časti sa náhľad prepne na daný krok. */}
        <div className="space-y-3">
          <div onFocusCapture={() => setStep("code")}>
            <Panel>
              <Section title="Obrazovka s kódom">
                <TextField label="Malý nadpis" value={form.code.eyebrow} onChange={(eyebrow) => update({ code: { ...form.code, eyebrow } })} />
                <TextField
                  label="Nadpis"
                  value={form.code.title}
                  onChange={(title) => update({ code: { ...form.code, title } })}
                  hint={FORMAT_HINT}
                />
                <TextField label="Výzva nad políčkom" value={form.code.prompt} onChange={(prompt) => update({ code: { ...form.code, prompt } })} />
                <TextField label="Tlačidlo" value={form.code.button} onChange={(button) => update({ code: { ...form.code, button } })} />
                <TextField label="Text pod tlačidlom" value={form.code.help} onChange={(help) => update({ code: { ...form.code, help } })} />
              </Section>
            </Panel>
          </div>

          <div onFocusCapture={() => setStep("form")}>
            <Panel>
              <Section title="Formulár">
                <TextField
                  label="Text nad výberom ľudí (pri pozvánke pre viacerých)"
                  value={form.pickerLabel}
                  onChange={(pickerLabel) => update({ pickerLabel })}
                />
                <TextField label="Tlačidlo na odoslanie" value={form.submitLabel} onChange={(submitLabel) => update({ submitLabel })} />
              </Section>

              <div className="mt-5">
                <Section title="Polia (zhora nadol)">
                  <p className="text-xs text-slate-500 -mt-1">
                    Polovičná šírka = dve polia vedľa seba (šetrí miesto na mobile).
                  </p>
                  <div className="space-y-2">
                    {form.fields.map((field, i) => (
                      <FieldCard
                        key={field.id}
                        field={field}
                        open={openId === field.id}
                        isFirst={i === 0}
                        isLast={i === form.fields.length - 1}
                        onToggle={() => setOpenId(openId === field.id ? null : field.id)}
                        onChange={(next) => setFields((fields) => replaceAt(fields, i, next))}
                        onMove={(dir) => setFields((fields) => move(fields, i, dir))}
                        onDelete={() => setDeleteId(field.id)}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={addQuestion}
                    className="w-full px-4 py-2 rounded-xl border border-dashed border-brand-300 bg-white text-brand-700 text-sm font-medium hover:bg-brand-50"
                  >
                    + Pridať vlastnú otázku
                  </button>
                </Section>
              </div>
            </Panel>
          </div>

          <div onFocusCapture={() => setStep("thanks")}>
            <Panel>
              <Section title="Poďakovanie po odoslaní">
                <TextField label="Nadpis" value={form.thanks.title} onChange={(title) => update({ thanks: { ...form.thanks, title } })} />
                <AreaField label="Text" value={form.thanks.text} onChange={(text) => update({ thanks: { ...form.thanks, text } })} />
                <TextField
                  label="Tlačidlo na hlavnú stránku"
                  value={form.thanks.button}
                  onChange={(button) => update({ thanks: { ...form.thanks, button } })}
                  hint="Prázdne = bez tlačidla."
                />
              </Section>
            </Panel>
          </div>
        </div>

        {/* Pravý panel: živý náhľad v iframe */}
        <div className="lg:sticky lg:top-24">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <Toggle options={STEP_LABELS} value={step} onChange={setStep} />
            <Toggle options={{ mobile: "📱 Mobil", desktop: "🖥 Počítač" }} value={device} onChange={setDevice} />
          </div>
          <div className="flex justify-center">
            <iframe
              ref={iframeRef}
              src="/editor/potvrdenie/nahlad"
              title="Náhľad formulára"
              className={`bg-white border border-brand-100 shadow-lg shadow-brand-500/10 transition-all ${
                device === "mobile"
                  ? "w-[390px] h-[720px] rounded-[2rem] border-8 border-slate-800"
                  : "w-full h-[70vh] lg:h-[calc(100vh-10rem)] rounded-3xl"
              }`}
            />
          </div>
          {device === "mobile" && (
            <p className="text-xs text-slate-500 text-center mt-2">
              Rozmer bežného telefónu — ak sa formulár zmestí sem, hostia ho uvidia celý bez scrollovania.
            </p>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={deleting != null}
        title="Odstrániť otázku?"
        variant="danger"
        confirmLabel="Odstrániť"
        cancelLabel="Zrušiť"
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          setFields((fields) => fields.filter((f) => f.id !== deleteId));
          setDeleteId(null);
        }}
        message={
          <>
            Otázka <strong className="text-slate-800">{deleting?.label || "bez názvu"}</strong> sa odstráni z
            formulára. Odpovede, ktoré už hostia poslali, ostanú uložené pri hosťoch.
          </>
        }
      />

      <ConfirmDialog
        open={confirmReset}
        title="Obnoviť pôvodný formulár?"
        variant="danger"
        confirmLabel="Obnoviť"
        cancelLabel="Zrušiť"
        isBusy={isPending}
        onCancel={() => setConfirmReset(false)}
        onConfirm={() =>
          run(resetRsvpForm, "Formulár vrátený na pôvodné nastavenie.", () => {
            const original = defaultForm();
            setConfirmReset(false);
            setIsCustom(false);
            setForm(original);
            setSavedJson(JSON.stringify(original));
            setOpenId(null);
          })
        }
        message="Všetky úpravy formulára (texty, polia aj vlastné otázky) sa zmažú. Odpovede hostí ostanú. Táto akcia sa nedá vrátiť späť."
      />
    </div>
  );
}

/* ---------- pole formulára ---------- */

function FieldCard({
  field: f,
  open,
  isFirst,
  isLast,
  onToggle,
  onChange,
  onMove,
  onDelete,
}: {
  field: FormField;
  open: boolean;
  isFirst: boolean;
  isLast: boolean;
  onToggle: () => void;
  onChange: (next: FormField) => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
}) {
  const set = (patch: Partial<FormField>) => onChange({ ...f, ...patch });
  const isCustom = f.kind === "custom";
  const isAttendance = f.kind === "attendance";
  const hasOptions = f.kind === "intolerances" || (isCustom && (f.input === "select" || f.input === "multiselect"));
  const hasPlaceholder = !isAttendance && !(isCustom && f.input === "yesno");

  return (
    <div className={`rounded-xl border ${open ? "border-brand-300 bg-brand-50/40" : "border-slate-100 bg-white"}`}>
      <div className="flex items-center gap-1 p-1.5 pl-3">
        <button type="button" onClick={onToggle} className="flex-1 min-w-0 text-left py-0.5">
          <span className={`block truncate font-medium ${f.hidden ? "text-slate-400 line-through" : "text-slate-800"}`}>
            {f.label || "Bez názvu"}
            {f.required && <span className="text-brand-400"> *</span>}
          </span>
          <span className="block text-xs text-slate-400 truncate">
            {isCustom ? `Vlastná otázka · ${CUSTOM_INPUT_LABELS[f.input]}` : BUILTIN_LABELS[f.kind as Exclude<FormField["kind"], "custom">]}
            {f.width === "full" && !isAttendance ? " · celá šírka" : ""}
            {f.onlyIfAttending ? " · iba keď príde" : ""}
          </span>
        </button>
        <button type="button" className={iconButton} disabled={isFirst} onClick={() => onMove(-1)} title="Vyššie">
          ↑
        </button>
        <button type="button" className={iconButton} disabled={isLast} onClick={() => onMove(1)} title="Nižšie">
          ↓
        </button>
        {!isAttendance && (
          <button
            type="button"
            className={iconButton}
            onClick={() => set({ hidden: !f.hidden })}
            title={f.hidden ? "Zobraziť vo formulári" : "Skryť z formulára"}
          >
            {f.hidden ? "◌" : "◉"}
          </button>
        )}
        {isCustom && (
          <button
            type="button"
            className={`${iconButton} hover:!bg-rose-50 hover:!text-rose-600`}
            onClick={onDelete}
            title="Odstrániť otázku"
          >
            ✕
          </button>
        )}
      </div>

      {open && (
        <div className="border-t border-brand-100 p-3 space-y-3">
          <TextField label={isCustom ? "Otázka" : "Nadpis poľa"} value={f.label} onChange={(label) => set({ label })} />

          {isCustom && (
            <SelectField label="Typ odpovede" value={f.input} options={CUSTOM_INPUT_LABELS} onChange={(input) => set({ input })} />
          )}

          {hasPlaceholder && (
            <TextField
              label="Sivý text v prázdnom poli"
              value={f.placeholder}
              onChange={(placeholder) => set({ placeholder })}
            />
          )}

          {hasOptions && (
            <AreaField
              label="Možnosti (každá na novom riadku)"
              value={f.options.join("\n")}
              onChange={(v) => set({ options: v.split("\n") })}
            />
          )}

          {isAttendance && (
            <div className="grid grid-cols-[1fr_4.5rem] gap-2">
              <TextField label="Tlačidlo „prídem“" value={f.yesLabel} onChange={(yesLabel) => set({ yesLabel })} />
              <TextField label="Emoji" value={f.yesEmoji} onChange={(yesEmoji) => set({ yesEmoji })} />
              <TextField label="Tlačidlo „neprídem“" value={f.noLabel} onChange={(noLabel) => set({ noLabel })} />
              <TextField label="Emoji" value={f.noEmoji} onChange={(noEmoji) => set({ noEmoji })} />
            </div>
          )}

          {!isAttendance && (
            <div className="grid grid-cols-2 gap-3">
              <SelectField
                label="Šírka"
                value={f.width}
                options={{ half: "Polovica", full: "Celá šírka" }}
                onChange={(width) => set({ width })}
              />
              <div className="space-y-1.5 pt-5">
                <Check label="Povinné" checked={f.required} onChange={(required) => set({ required })} />
                <Check
                  label="Iba keď hosť príde"
                  checked={f.onlyIfAttending}
                  onChange={(onlyIfAttending) => set({ onlyIfAttending })}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-700">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="w-4 h-4 accent-brand-500" />
      {label}
    </label>
  );
}

function Toggle<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Record<T, string>;
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex p-1 rounded-full bg-white/80 border border-brand-100">
      {(Object.keys(options) as T[]).map((k): ReactNode => (
        <button
          key={k}
          type="button"
          onClick={() => onChange(k)}
          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
            value === k ? "bg-brand-600 text-white" : "text-slate-600 hover:text-brand-700"
          }`}
        >
          {options[k]}
        </button>
      ))}
    </div>
  );
}
