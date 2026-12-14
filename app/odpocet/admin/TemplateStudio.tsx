"use client";

import Picker from "@/app/components/Picker";
import { fontOptions } from "@/app/odpocet/components/font-options";
import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";

import Poster from "@/app/odpocet/components/Poster";
import {
  DATE_STYLES,
  defaultData,
  DIGITS,
  FRAMES,
  LAYOUTS,
  ORNAMENTS,
  WINDOW_LAYOUTS,
  type CountdownData,
  type Kind,
  type Style,
  type Template,
} from "@/app/odpocet/lib/designs";

import { proposeTemplateAction, saveCustomTemplateAction } from "./actions";

const MAX_SIDE = 1200;
const MAX_BASE64 = 1_000_000;

/** Zmenší obrázok na JPEG (do limitu server action) a vráti base64 + náhľad. */
async function prepareImage(file: File): Promise<{ base64: string; previewUrl: string }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const q of [0.86, 0.75, 0.6, 0.45]) {
      const dataUrl = canvas.toDataURL("image/jpeg", q);
      const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
      if (base64.length <= MAX_BASE64) return { base64, previewUrl: dataUrl };
    }
    throw new Error("too-big");
  } finally {
    bitmap.close();
  }
}

export function sampleData(tpl: Pick<Template, "id" | "style" | "kind">): CountdownData {
  return {
    ...defaultData("sk"),
    kind: tpl.kind ?? "countdown",
    template: tpl.id,
    style: { ...tpl.style },
    name1: "Emma",
    name2: "Jack",
    date: "2027-06-12",
    place: "Lakeside Manor",
  };
}

type Draft = { name: string; kind: Kind; style: Style };

const LABELS: Record<string, Record<string, string>> = {
  layout: { center: "Na stred", editorial: "Editoriál", top: "Fotka hore", arch: "Fotka v oblúku", circle: "Fotka v kruhu", polaroid: "Polaroid" },
  digits: { cards: "Kartičky", glass: "Sklo", plain: "Čísla", circles: "Krúžky", outline: "Obrys", line: "V riadku", days: "Iba dni" },
  frame: { none: "Žiadny", thin: "Tenký", double: "Dvojitý", inset: "Vnútorný", corners: "Rohy", rounded: "Zaoblený", dashed: "Prerušovaný", deco: "Art deco", arch: "Oblúk" },
  ornament: { none: "Žiadne", leaves: "Listy", flowers: "Kvety", stars: "Hviezdy", hearts: "Srdiečka", confetti: "Konfety", rings: "Prstienky", sparkle: "Iskry", waves: "Vlny", petals: "Lupene", dots: "Bodky" },
  dateStyle: { long: "Slovom", dots: "S bodkami", numeric: "Číslami" },
};

/**
 * Štúdio vlastnej šablóny: nahratie predlohy → AI návrh → doladenie → uloženie.
 * Pri `editing` upravuje existujúcu vlastnú šablónu.
 */
export default function TemplateStudio({
  editing,
  onClose,
  onSaved,
}: {
  editing: Template | null;
  onClose: () => void;
  onSaved: (tpl: Template, isNew: boolean) => void;
}) {
  const [reference, setReference] = useState<{ base64: string; previewUrl: string } | null>(null);
  const [hint, setHint] = useState("");
  const [draft, setDraft] = useState<Draft | null>(editing ? { name: editing.name, kind: editing.kind ?? "countdown", style: { ...editing.style } } : null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [proposing, startProposing] = useTransition();
  const [saving, startSaving] = useTransition();
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const busy = proposing || saving;

  useEffect(() => {
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = original;
      window.removeEventListener("keydown", onKey);
    };
  }, [busy, onClose]);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) return setError("Vyber obrázok (JPEG, PNG, WebP).");
    try {
      setReference(await prepareImage(file));
    } catch {
      setError("Obrázok sa nepodarilo načítať.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const propose = () => {
    if (!reference) return;
    setError(null);
    startProposing(async () => {
      try {
        const r = await proposeTemplateAction(reference.base64, "image/jpeg", hint);
        if (!r.ok) return setError(r.error);
        setDraft((d) => ({ name: editing && d ? d.name : r.proposal.name, kind: r.proposal.kind, style: r.proposal.style }));
        setNotes(r.proposal.notes);
      } catch {
        setError("AI návrh zlyhal. Skús to znova.");
      }
    });
  };

  const save = () => {
    if (!draft) return;
    setError(null);
    startSaving(async () => {
      try {
        const r = await saveCustomTemplateAction({ id: editing?.id, name: draft.name, kind: draft.kind, style: draft.style });
        if (!r.ok) return setError(r.error);
        onSaved(r.template, !editing);
      } catch {
        setError("Uloženie zlyhalo.");
      }
    });
  };

  const setStyle = <K extends keyof Style>(key: K, value: Style[K]) => setDraft((d) => (d ? { ...d, style: { ...d.style, [key]: value } } : d));

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="studio-title">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => !busy && onClose()} />
      <div className="relative w-full max-w-6xl max-h-full overflow-y-auto bg-white sm:rounded-3xl shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 sm:px-6 py-4 bg-white/95 backdrop-blur border-b border-slate-100">
          <h2 id="studio-title" className="font-serif text-xl text-slate-900">
            {editing ? `Upraviť šablónu „${editing.name}“` : "Nová šablóna z obrázka"}
          </h2>
          <button type="button" onClick={onClose} disabled={busy} className="min-h-10 px-3 rounded-full text-slate-500 hover:bg-slate-100 disabled:opacity-40" aria-label="Zavrieť">
            ✕
          </button>
        </div>

        <div className="p-5 sm:p-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.1fr)]">
          {/* Predloha */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">1 · Predloha</h3>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                onFile(e.dataTransfer.files[0]);
              }}
              onClick={() => fileRef.current?.click()}
              className={`relative grid place-items-center aspect-[4/5] rounded-2xl border-2 border-dashed cursor-pointer overflow-hidden transition ${
                dragOver ? "border-brand-500 bg-brand-50" : "border-slate-200 bg-slate-50 hover:bg-slate-100"
              }`}
            >
              {reference ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={reference.previewUrl} alt="Predloha" className="absolute inset-0 w-full h-full object-contain" />
              ) : (
                <div className="text-center px-6 text-sm text-slate-500">
                  <div className="text-3xl mb-2">🖼️</div>
                  Pretiahni sem obrázok
                  <br />
                  alebo klikni a vyber súbor
                </div>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            <label className="block mt-3">
              <span className="text-xs text-slate-500">Poznámka pre AI (voliteľné)</span>
              <textarea
                value={hint}
                onChange={(e) => setHint(e.target.value)}
                maxLength={500}
                rows={2}
                placeholder="napr. „chcem to ako Save the Date“, „bez fotky“"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <button
              type="button"
              onClick={propose}
              disabled={!reference || busy}
              className="mt-2 w-full min-h-11 rounded-full bg-gradient-to-r from-fuchsia-500 to-amber-400 text-white text-sm font-medium shadow hover:opacity-90 disabled:opacity-40"
            >
              {proposing ? "AI analyzuje predlohu…" : draft && reference ? "✨ Navrhnúť znova" : "✨ Navrhnúť šablónu"}
            </button>
            {proposing && <p className="mt-2 text-xs text-slate-500 text-center">Trvá to zvyčajne 10–40 sekúnd.</p>}
          </section>

          {/* Náhľad */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">2 · Náhľad</h3>
            {draft ? (
              <Poster demo data={sampleData({ id: editing?.id ?? "preview", style: draft.style, kind: draft.kind })} className="rounded-2xl shadow-lg" />
            ) : (
              <div className="grid place-items-center aspect-[4/5] rounded-2xl bg-slate-50 text-sm text-slate-400 text-center px-6">Tu sa zobrazí návrh šablóny</div>
            )}
            {notes && <p className="mt-3 text-xs text-slate-600 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">💡 {notes}</p>}
          </section>

          {/* Doladenie */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">3 · Doladenie</h3>
            {draft ? (
              <div className="grid gap-3 text-sm">
                <Field label="Názov">
                  <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={80} className={inputCls} />
                </Field>
                <Field label="Typ">
                  <Picker
                    value={draft.kind}
                    onChange={(v) => v && setDraft({ ...draft, kind: v })}
                    options={[
                      { value: "countdown" as Kind, label: "Odpočet", emoji: "⏳" },
                      { value: "save-the-date" as Kind, label: "Save the Date", emoji: "💌" },
                    ]}
                    ariaLabel="Typ"
                    className={inputCls}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <EnumField label="Rozloženie" k="layout" options={LAYOUTS} value={draft.style.layout} onChange={(v) => setStyle("layout", v)} />
                  <EnumField label="Čísla" k="digits" options={DIGITS} value={draft.style.digits} onChange={(v) => setStyle("digits", v)} />
                  <EnumField label="Rámik" k="frame" options={FRAMES} value={draft.style.frame} onChange={(v) => setStyle("frame", v)} />
                  <EnumField label="Ozdoby" k="ornament" options={ORNAMENTS} value={draft.style.ornament} onChange={(v) => setStyle("ornament", v)} />
                  <EnumField label="Dátum" k="dateStyle" options={DATE_STYLES} value={draft.style.dateStyle} onChange={(v) => setStyle("dateStyle", v)} />
                  <Field label="Verzálky">
                    <label className="flex items-center gap-2 min-h-10">
                      <input type="checkbox" checked={draft.style.uppercase} onChange={(e) => setStyle("uppercase", e.target.checked)} />
                      <span className="text-slate-600">Text veľkými</span>
                    </label>
                  </Field>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <ColorField label="Pozadie" value={draft.style.bg} onChange={(v) => setStyle("bg", v ?? "#ffffff")} />
                  <ColorField label="Prechod" value={draft.style.bg2} onChange={(v) => setStyle("bg2", v)} optional />
                  <ColorField label="Text" value={draft.style.text} onChange={(v) => setStyle("text", v ?? "#ffffff")} />
                  <ColorField label="Akcent" value={draft.style.accent} onChange={(v) => setStyle("accent", v ?? "#ffffff")} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Písmo mien">
                    <Picker
                      value={draft.style.nameFont}
                      onChange={(v) => v && setStyle("nameFont", v)}
                      options={fontOptions()}
                      searchPlaceholder="Hľadať písmo…"
                      ariaLabel="Písmo mien"
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Písmo textu">
                    <Picker
                      value={draft.style.bodyFont}
                      onChange={(v) => v && setStyle("bodyFont", v)}
                      options={fontOptions()}
                      searchPlaceholder="Hľadať písmo…"
                      ariaLabel="Písmo textu"
                      className={inputCls}
                    />
                  </Field>
                  <RangeField label="Veľkosť mien" min={0.6} max={1.6} value={draft.style.nameScale} onChange={(v) => setStyle("nameScale", v)} />
                  <RangeField label="Veľkosť textu" min={0.8} max={1.3} value={draft.style.textScale} onChange={(v) => setStyle("textScale", v)} />
                </div>
                {WINDOW_LAYOUTS.includes(draft.style.layout) && (
                  <p className="text-xs text-slate-500">Rozloženie s fotkou — v náhľade je prázdne okno, používateľ si doň nahrá vlastnú fotku.</p>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-400">Najprv nahraj predlohu a nechaj AI navrhnúť šablónu.</p>
            )}
          </section>
        </div>

        <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-3 px-5 sm:px-6 py-4 bg-slate-50 border-t border-slate-100">
          {error && <span className="mr-auto text-sm text-red-600">{error}</span>}
          <button type="button" onClick={onClose} disabled={busy} className="min-h-10 px-4 rounded-full border border-slate-200 bg-white text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-40">
            Zrušiť
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!draft || !draft.name.trim() || busy}
            className="min-h-10 px-5 rounded-full bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-40"
          >
            {saving ? "Ukladám…" : editing ? "Uložiť zmeny" : "Pridať šablónu"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

const inputCls = "w-full min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs text-slate-500 mb-1">{label}</span>
      {children}
    </label>
  );
}

function EnumField<T extends string>({ label, k, options, value, onChange }: { label: string; k: string; options: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <Field label={label}>
      <Picker
        value={value}
        onChange={(v) => v !== null && onChange(v)}
        options={options.map((o) => ({ value: o, label: LABELS[k]?.[o] ?? o }))}
        ariaLabel={label}
        className={inputCls}
      />
    </Field>
  );
}

function ColorField({ label, value, onChange, optional }: { label: string; value: string | null; onChange: (v: string | null) => void; optional?: boolean }) {
  return (
    <div>
      <span className="block text-xs text-slate-500 mb-1">{label}</span>
      <div className="flex items-center gap-1">
        <input
          type="color"
          value={value ?? "#ffffff"}
          onChange={(e) => onChange(e.target.value)}
          className={`h-10 w-full rounded-lg border border-slate-200 cursor-pointer ${value == null ? "opacity-30" : ""}`}
          aria-label={label}
        />
      </div>
      {optional && (
        <button type="button" onClick={() => onChange(value == null ? "#ffffff" : null)} className="mt-1 text-[11px] text-slate-500 underline">
          {value == null ? "zapnúť" : "vypnúť"}
        </button>
      )}
    </div>
  );
}

function RangeField({ label, min, max, value, onChange }: { label: string; min: number; max: number; value: number; onChange: (v: number) => void }) {
  return (
    <Field label={`${label} · ${value.toFixed(2)}`}>
      <input type="range" min={min} max={max} step={0.05} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full" />
    </Field>
  );
}
