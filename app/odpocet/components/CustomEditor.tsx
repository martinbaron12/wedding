"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import ConfirmDialog from "@/app/guests/ConfirmDialog";

import { createCountdownAction, deleteCountdownAction, updateCountdownAction, type ActionError } from "../actions";
import { starterCanvas, type CanvasDoc } from "../lib/canvas";
import { customKind, type CustomDesign } from "../lib/custom";
import { defaultData, LIMITS, namesText, type CountdownData } from "../lib/designs";
import { formatDate, LANG_FLAGS, LANG_LABELS, LANGS, UI, type Lang, type UiLang } from "../lib/i18n";
import { removeMine, saveMine } from "../lib/mine";
import { sanitizeStory, starterStory, type StoryDoc } from "../lib/story";
import CanvasEditor from "./CanvasEditor";
import StoryEditor from "./StoryEditor";
import { WEDDING_SITE_READY } from "../lib/launch";
import Versions, { loadVersions, moveVersions, quickSaveVersion } from "./Versions";

export type CustomMode = CustomDesign["type"];

type Kind = CountdownData["kind"];

/** Rozpracovaný návrh — zvlášť pre každý režim a typ (odpočet / Save the Date). */
const draftKey = (mode: CustomMode, kind: Kind) => `nasden:custom-${mode}-${kind}`;
// Odpočet aj Save the Date sa vytvárajú na /save-the-date.
const HOME: Record<Kind, string> = { countdown: "/save-the-date", "save-the-date": "/save-the-date" };

type Props = {
  mode: CustomMode;
  uiLang: UiLang;
  origin: string;
  product: string;
  edit?: { slug: string; token: string; data: CountdownData };
  /** Vnorený do editora na /odpocet a /save-the-date (bez vlastnej hlavičky a menu). */
  embedded?: boolean;
  /** Typ pri vytváraní (pri úprave sa berie z uloženého). */
  kind?: Kind;
  /** Mená, dátum… z editora šablón, aby sa pri prepnutí nestratili. */
  initialData?: CountdownData;
};

type Draft = { data: CountdownData; story?: StoryDoc; canvas?: CanvasDoc };

const namesOf = (d: CountdownData) => namesText(d) || "Ema & Adam";
const dateOf = (d: CountdownData) => (d.date ? formatDate(d.lang, d.date) : "Dátum svadby");
const eyebrowOf = (kind: Kind) => (kind === "save-the-date" ? "Save the Date" : "Do svadby zostáva");

/**
 * Úplne vlastné Save the Date — bez šablóny. Dva režimy:
 *   blocks — stránka z blokov ako hlavná stránka svadby,
 *   canvas — voľný plagát 4:5 z vrstiev.
 * Bez účtu: po vytvorení dostane autor tajný odkaz na úpravy (ako pri šablónach).
 */
export default function CustomEditor({ mode, uiLang, product, edit, embedded = false, kind: kindProp = "save-the-date", initialData }: Props) {
  const router = useRouter();
  const t = UI[uiLang];
  const editCustom = edit?.data.custom;

  const kind: Kind = edit?.data.kind ?? kindProp;
  // Iba pri pripojení — rodič posiela nový objekt pri každom vykreslení.
  const [initial] = useState(initialData);
  const [data, setData] = useState<CountdownData>(
    () => edit?.data ?? { ...(initial ?? defaultData(uiLang as Lang, "Europe/Bratislava", "std-classic")), kind, custom: null },
  );
  const [story, setStory] = useState<StoryDoc | null>(editCustom?.type === "blocks" ? editCustom.story : mode === "blocks" ? starterStory(kind, "champagne") : null);
  const [canvas, setCanvas] = useState<CanvasDoc | null>(editCustom?.type === "canvas" ? editCustom.canvas : null);
  const [ready, setReady] = useState(Boolean(edit));
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ slug: string; token: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [versionCount, setVersionCount] = useState(0);
  const [versionNote, setVersionNote] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  // Rozpracovaný návrh z prehliadača + časové pásmo.
  useEffect(() => {
    if (edit) return;
    const id = setTimeout(() => {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      let draft: Draft | null = null;
      try {
        draft = JSON.parse(localStorage.getItem(draftKey(mode, kind)) ?? "null");
      } catch {
        /* nič */
      }
      let loaded: CountdownData | null = null;
      if (draft?.data) {
        loaded = { ...draft.data, kind, timeZone: draft.data.timeZone || tz };
        setData(loaded);
        const savedStory = draft.story ? sanitizeStory(draft.story) : null;
        if (savedStory) setStory(savedStory);
        if (draft.canvas) setCanvas(draft.canvas);
      } else if (tz && !initial) {
        setData((d) => ({ ...d, timeZone: tz }));
      }
      // Voľný plagát začína rovno pripraveným plagátom s menami a dátumom.
      if (mode === "canvas" && !draft?.canvas) {
        setCanvas((c) => c ?? starterCanvas(namesOf(loaded ?? dataRef.current), dateOf(loaded ?? dataRef.current), eyebrowOf(kind)));
      }
      setReady(true);
    }, 0);
    return () => clearTimeout(id);
  }, [edit, mode, kind, initial]);

  // Priebežné ukladanie návrhu.
  useEffect(() => {
    if (edit || created || !ready) return;
    const id = setTimeout(() => {
      try {
        const draft: Draft = { data, ...(mode === "blocks" ? { story: story ?? undefined } : { canvas: canvas ?? undefined }) };
        localStorage.setItem(draftKey(mode, kind), JSON.stringify(draft));
      } catch {
        /* nič */
      }
    }, 500);
    return () => clearTimeout(id);
  }, [data, story, canvas, edit, created, ready, mode, kind]);

  const versionsKey = edit ? `nasden:versions:${edit.slug}` : `nasden:versions-${mode}-${kind}`;
  useEffect(() => {
    if (showVersions) return;
    const id = setTimeout(() => setVersionCount(loadVersions(versionsKey).length), 0);
    return () => clearTimeout(id);
  }, [versionsKey, showVersions]);

  useEffect(() => {
    if (!versionNote) return;
    const id = setTimeout(() => setVersionNote(null), 2500);
    return () => clearTimeout(id);
  }, [versionNote]);

  /* ---------- Krok späť / dopredu ---------- */
  type Snap = { story: StoryDoc | null; canvas: CanvasDoc | null };
  const past = useRef<Snap[]>([]);
  const future = useRef<Snap[]>([]);
  const lastRecord = useRef(0);
  const [hist, setHist] = useState({ past: 0, future: 0 });
  const syncHist = () => setHist({ past: past.current.length, future: future.current.length });
  const nowSnap = (): Snap => ({ story, canvas });

  /** Zapíše stav pred zmenou. Rýchle zmeny za sebou (ťahanie, posuvník) sú jeden krok. */
  const record = () => {
    const now = Date.now();
    if (now - lastRecord.current > 700 || !past.current.length) {
      past.current = [...past.current.slice(-79), nowSnap()];
    }
    lastRecord.current = now;
    future.current = [];
    syncHist();
  };
  const applySnap = (snap: Snap) => {
    setStory(snap.story);
    setCanvas(snap.canvas);
    lastRecord.current = 0;
    syncHist();
  };
  const undo = () => {
    const prev = past.current.at(-1);
    if (!prev) return;
    past.current = past.current.slice(0, -1);
    future.current = [nowSnap(), ...future.current];
    applySnap(prev);
  };
  const redo = () => {
    const next = future.current[0];
    if (!next) return;
    future.current = future.current.slice(1);
    past.current = [...past.current, nowSnap()];
    applySnap(next);
  };
  const changeStory = (doc: StoryDoc | null) => {
    record();
    setStory(doc);
  };
  const changeCanvas = (doc: CanvasDoc | null) => {
    record();
    setCanvas(doc);
  };

  // Klávesnica: ⌘/Ctrl+Z späť, ⇧⌘Z alebo Ctrl+Y dopredu (v textových poliach ostáva ich vlastné späť).
  const undoRef = useRef({ undo, redo });
  useEffect(() => {
    undoRef.current = { undo, redo };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) {
        const type = (el as HTMLInputElement).type;
        if (el.tagName !== "INPUT" || !["color", "range", "checkbox", "radio", "button"].includes(type)) return;
      }
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        undoRef.current.undo();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        e.preventDefault();
        undoRef.current.redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const names = namesOf(data);
  const dateText = dateOf(data);

  /**
   * Zmena mien / dátumu v základných údajoch sa prepíše aj do textov plagátu,
   * ktoré sa s nimi ešte zhodujú (vlastné úpravy textu ostanú). Stránka
   * z blokov berie mená a dátum priamo zo základných údajov.
   */
  const changeData = (next: CountdownData) => {
    const swaps: [string, string][] = [
      [names, namesOf(next)],
      [dateText, dateOf(next)],
    ].filter(([a, b]) => a !== b) as [string, string][];
    setData(next);
    if (!swaps.length) return;
    const swap = (text: string) => swaps.reduce((acc, [a, b]) => (acc === a ? b : acc), text);
    if (canvas) {
      const layers = canvas.layers.map((l) => (l.type === "text" && swap(l.text) !== l.text ? { ...l, text: swap(l.text) } : l));
      if (layers.some((l, i) => l !== canvas.layers[i])) changeCanvas({ ...canvas, layers });
    }
  };

  /** Zahodí rozpracovaný návrh (aj z prehliadača) a začne sa odznova. */
  const resetDraft = () => {
    try {
      localStorage.removeItem(draftKey(mode, kind));
    } catch {
      /* nič */
    }
    if (mode === "blocks") changeStory(starterStory(kind, "champagne"));
    else changeCanvas(starterCanvas(names, dateText, eyebrowOf(kind)));
    setError(null);
    setConfirmReset(false);
  };

  const design = (): CustomDesign | null => {
    if (mode === "blocks") {
      return story ? { type: "blocks", story } : null;
    }
    return canvas ? { type: "canvas", canvas } : null;
  };

  const stamp = () => new Date().toLocaleString("sk-SK", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });

  const errorText = (code: ActionError | string) => (t.errors as Record<string, string>)[code] ?? t.errors.generic;

  const save = async () => {
    setError(null);
    if (!data.name1.trim() && !data.name2.trim()) return setError(t.errors.names);
    if (!data.date) return setError(t.errors.date);
    const custom = design();
    if (!custom) return setError("Najprv si priprav dizajn.");
    const payload: CountdownData = { ...data, kind: customKind(custom), custom };
    setSaving(true);
    try {
      if (edit) {
        const r = await updateCountdownAction(edit.slug, edit.token, payload);
        if (!r.ok) return setError(errorText(r.error));
        if (quickSaveVersion(versionsKey, custom, `Uložené ${stamp()}`)) setVersionCount(loadVersions(versionsKey).length);
        setSavedFlash(true);
        setTimeout(() => setSavedFlash(false), 2200);
        router.refresh();
      } else {
        const r = await createCountdownAction(payload, "");
        if (!r.ok) return setError(errorText(r.error));
        saveMine({ slug: r.slug, token: r.token, title: namesText(data), date: data.date, createdAt: Date.now() });
        try {
          localStorage.removeItem(draftKey(mode, kind));
        } catch {
          /* nič */
        }
        // Verzie idú s odkazom, aby boli po ruke aj pri ďalšej úprave.
        const linkKey = `nasden:versions:${r.slug}`;
        moveVersions(versionsKey, linkKey);
        quickSaveVersion(linkKey, custom, `Uložené ${stamp()}`);
        setCreated({ slug: r.slug, token: r.token });
        router.push(`/save-the-date/${r.slug}/hotovo?k=${encodeURIComponent(r.token)}`);
      }
    } catch {
      setError(t.errors.generic);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!edit) return;
    const r = await deleteCountdownAction(edit.slug, edit.token);
    setConfirmDelete(false);
    if (!r.ok) return setError(errorText(r.error));
    removeMine(edit.slug);
    router.push(HOME[kind]);
  };


  const nav = (
    <nav className="max-w-7xl mx-auto w-full flex items-center justify-between gap-3 px-4 sm:px-6 py-4">
      <Link href={WEDDING_SITE_READY ? "/" : HOME[kind]} className="font-serif text-xl tracking-wide text-slate-900">
        {product}
      </Link>
      <Link href={HOME[kind]} className="text-sm text-slate-600 hover:text-slate-900">
        ← {product}
      </Link>
    </nav>
  );



  const title = kind === "save-the-date" ? "Save the Date" : "Odpočet";

  /** Odloží aktuálny stav ako novú verziu a dá sa hneď pokračovať. */
  const quickSave = () => {
    const current = design();
    if (!current) return;
    const r = quickSaveVersion(versionsKey, current);
    if (r === "same") setVersionNote("Tento stav už máš uložený");
    else if (r) {
      setVersionNote(`Uložené ako „${r}“`);
      setVersionCount((n) => n + 1);
    } else setVersionNote("Nepodarilo sa uložiť — prehliadač nemá miesto");
  };

  const btn = "inline-flex items-center justify-center gap-1.5 min-h-10 px-4 rounded-full text-sm font-medium transition";
  /** Lišta s verziami — priamo v editore, nad blokmi a náhľadom. */
  const versionBar = (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
      <div className="flex items-center rounded-full border border-slate-300 bg-white">
        <button
          type="button"
          onClick={undo}
          disabled={!hist.past}
          title="Krok späť (⌘/Ctrl + Z)"
          className={`${btn} rounded-r-none text-slate-800 hover:bg-slate-100 disabled:opacity-35`}
        >
          ↶ Späť
        </button>
        <span className="w-px h-6 bg-slate-200" aria-hidden="true" />
        <button
          type="button"
          onClick={redo}
          disabled={!hist.future}
          title="Krok dopredu (⇧ ⌘/Ctrl + Z)"
          className={`${btn} rounded-l-none text-slate-800 hover:bg-slate-100 disabled:opacity-35`}
        >
          Dopredu ↷
        </button>
      </div>
      <button type="button" onClick={quickSave} className={`${btn} bg-slate-900 text-white hover:bg-slate-800`}>
        💾 Uložiť verziu
      </button>
      <button type="button" onClick={() => setShowVersions(true)} className={`${btn} border border-slate-300 bg-white text-slate-800 hover:border-slate-500`}>
        🕘 Verzie
        {versionCount > 0 && <span className="min-w-5 h-5 px-1.5 rounded-full bg-slate-900 text-white text-[11px] leading-5">{versionCount}</span>}
      </button>
      {!edit && (
        <button type="button" onClick={() => setConfirmReset(true)} className={`${btn} text-slate-600 hover:bg-slate-100`}>
          ↺ Začať odznova
        </button>
      )}
      <span className="ml-auto text-xs text-slate-500" role="status">
        {versionNote ? <span className="text-emerald-700 font-medium">✓ {versionNote}</span> : "Ulož si rozpracovaný stav a kedykoľvek sa k nemu vráť."}
      </span>
    </div>
  );

  /** Uloženie a ďalšie akcie — sedia priamo pod náhľadom. */
  const actions = (
    <div className="w-full grid gap-2">
      <button
        type="button"
        onClick={save}
        disabled={saving || !ready}
        className="w-full min-h-12 px-6 rounded-full bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 shadow-lg shadow-slate-900/15"
      >
        {saving ? t.saving : edit ? t.saveChanges : t.save}
      </button>
      {edit && (
        <div className="flex flex-wrap gap-2">
            <Link href={`/save-the-date/${edit.slug}`} target="_blank" className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-11 px-4 rounded-full border border-slate-300 bg-white text-sm font-medium text-slate-800 hover:border-slate-500 hover:bg-slate-50 transition">
              {t.open} ↗
            </Link>
            <button type="button" onClick={() => setConfirmDelete(true)} className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-11 px-4 rounded-full border border-rose-200 bg-white text-sm font-medium text-rose-600 hover:border-rose-400 hover:bg-rose-50 transition">
              {t.deleteCd}
            </button>
        </div>
      )}
      <p className="text-xs text-center min-h-4" role="status">
        {error ? (
          <span className="text-rose-600">{error}</span>
        ) : savedFlash ? (
          <span className="text-emerald-700">{t.saved}</span>
        ) : edit ? (
          <span className="text-slate-500">Zmeny sa prejavia na odkaze až po uložení.</span>
        ) : (
          <span className="text-slate-500">Návrh sa priebežne ukladá v tomto prehliadači.</span>
        )}
      </p>
    </div>
  );

  return (
    <Shell embedded={embedded} nav={nav}>
      <div ref={rootRef} className="grid gap-6 scroll-mt-4 pb-6">
        {!embedded && (
          <header>
            <p className="text-xs uppercase tracking-[0.25em] text-slate-500">Úprava</p>
            <h1 className="font-serif text-3xl sm:text-4xl text-slate-900 mt-1">
              {mode === "blocks" ? `${title} ako stránka` : `${title} ako plagát`}
            </h1>
          </header>
        )}

        <BasicInfo data={data} onChange={changeData} />

        {!ready ? (
          <div className="h-64 rounded-3xl bg-white/60 border border-slate-200 animate-pulse" />
        ) : mode === "blocks" ? (
          story && (
            <div className="grid gap-3">
              {versionBar}
              <StoryEditor data={data} doc={story} onChange={changeStory} actions={actions} />
            </div>
          )
        ) : (
          canvas && (
            <div className="grid gap-3">
              {versionBar}
              <CanvasEditor data={data} canvas={canvas} onChange={changeCanvas} actions={actions} />
            </div>
          )
        )}
      </div>

      {showVersions && (
        <Versions
          storageKey={versionsKey}
          data={data}
          current={design()}
          onRestore={(d) => (d.type === "blocks" ? changeStory(d.story) : changeCanvas(d.canvas))}
          onClose={() => setShowVersions(false)}
        />
      )}

      <ConfirmDialog
        open={confirmReset}
        title="Začať odznova?"
        message={mode === "blocks" ? "Rozpracovaná stránka sa zahodí a začneš nanovo so štýlom Šampanské. Mená, dátum a uložené verzie ostanú." : "Rozpracovaný plagát sa zahodí a začneš nanovo. Mená a dátum ostanú."}
        confirmLabel="Zahodiť a začať odznova"
        variant="danger"
        onConfirm={resetDraft}
        onCancel={() => setConfirmReset(false)}
      />

      <ConfirmDialog
        open={confirmDelete}
        title={t.deleteCd}
        message={t.deleteConfirm}
        confirmLabel={t.deleteCd}
        variant="danger"
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </Shell>
  );
}

/** Samostatná stránka (úprava) má menu a pozadie; vnorený editor iba obsah. */
function Shell({ embedded, nav, children }: { embedded: boolean; nav: ReactNode; children: ReactNode }) {
  if (embedded) return <div>{children}</div>;
  return (
    <main className="flex-1 bg-gradient-to-b from-rose-50 via-white to-sky-50 pb-28">
      {nav}
      <div className="editor-zoom max-w-7xl mx-auto px-4 sm:px-6">{children}</div>
    </main>
  );
}

/* ---------- základné údaje ---------- */

const input = "w-full min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900";

function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="block text-xs font-medium text-slate-500 mb-1">{label}</span>
      {children}
    </label>
  );
}

function BasicInfo({ data, onChange }: { data: CountdownData; onChange: (d: CountdownData) => void }) {
  const set = (patch: Partial<CountdownData>) => onChange({ ...data, ...patch });
  return (
    <section className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_80px_1fr_170px_120px_1fr_160px]">
      <Field label="Meno">
        <input className={input} value={data.name1} maxLength={LIMITS.name} onChange={(e) => set({ name1: e.target.value })} placeholder="Ema" />
      </Field>
      <Field label="Spojka">
        <input className={input} value={data.joiner} maxLength={LIMITS.joiner} onChange={(e) => set({ joiner: e.target.value })} />
      </Field>
      <Field label="Meno">
        <input className={input} value={data.name2} maxLength={LIMITS.name} onChange={(e) => set({ name2: e.target.value })} placeholder="Adam" />
      </Field>
      <Field label="Dátum svadby">
        <input type="date" className={input} value={data.date} onChange={(e) => set({ date: e.target.value })} />
      </Field>
      <Field label="Čas">
        <input type="time" className={input} value={data.time} onChange={(e) => set({ time: e.target.value })} />
      </Field>
      <Field label="Miesto">
        <input className={input} value={data.place} maxLength={LIMITS.place} onChange={(e) => set({ place: e.target.value })} placeholder="Bratislava" />
      </Field>
      <Field label="Jazyk">
        <select className={input} value={data.lang} onChange={(e) => set({ lang: e.target.value as Lang })}>
          {LANGS.map((l) => (
            <option key={l} value={l}>
              {LANG_FLAGS[l]} {LANG_LABELS[l]}
            </option>
          ))}
        </select>
      </Field>
      <p className="text-xs text-slate-500 sm:col-span-2 lg:col-span-7">
        Mená a dátum sú v názve odkazu, v náhľade pri zdieľaní a v pozvánke do kalendára. Odpočítavanie v dizajne sa počíta do tohto dátumu a času.
      </p>
    </section>
  );
}

