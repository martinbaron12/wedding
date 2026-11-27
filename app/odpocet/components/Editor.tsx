"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
  createCountdownAction,
  deleteCountdownAction,
  updateCountdownAction,
  type ActionError,
} from "../actions";
import {
  DATE_STYLES,
  DIGITS,
  defaultData,
  eventInstant,
  FONTS,
  fontFamily,
  FRAMES,
  isoInDays,
  LAYOUTS,
  LIMITS,
  ORNAMENTS,
  PALETTES,
  SLUG_PREFIX_MAX,
  SLUG_RE,
  suggestSlug,
  registerTemplates,
  templateById,
  templateMatches,
  WINDOW_LAYOUTS,
  type TemplateFilter,
  namesText,
  type CountdownData,
  type Style,
} from "../lib/designs";
import { BADGE_ICON, buildCatalog, type CatalogEntry } from "../lib/catalog";
import { LANG_FLAGS, LANG_LABELS, LANGS, UI, UI_LANGS, type Lang, type UiLang } from "../lib/i18n";
import { readMine, removeMine, saveMine, type MineItem } from "../lib/mine";
import CustomEditor, { type CustomMode } from "./CustomEditor";
import OwnerPanel from "./OwnerPanel";
import Poster from "./Poster";
import { WEDDING_SITE_READY } from "../lib/launch";
import Upsell from "./Upsell";
import { uploadCountdownImage } from "./upload-image";

const DEFAULT_CATALOG = buildCatalog([]);

type Tab = "templates" | "content" | "design" | "photo";

/** Šablóny po stranách — 4 × 3 namiesto dlhého scrollovania. */
const TEMPLATES_PER_PAGE = 12;

/** Šablóna alebo úplne vlastný dizajn (stránka z blokov / voľný plagát). */
type DesignMode = "template" | CustomMode;
const DESIGN_MODES: DesignMode[] = ["template", "blocks", "canvas"];
const designModeKey = (primary: CountdownData["kind"]) => `nasden:design-mode:${primary}`;

/** Každá stránka (/odpocet, /save-the-date) má vlastný rozpracovaný návrh. */
const draftKey = (primary: CountdownData["kind"]) => (primary === "save-the-date" ? "nasden:std-draft" : "nasden:odpocet-draft");

type Props = {
  uiLang: UiLang;
  origin: string;
  product: string;
  /** Úprava existujúceho odpočtu. */
  edit?: { slug: string; token: string; data: CountdownData; views: number; eventAtIso: string };
  /** Z URL: `?t=` šablóna, `?kind=std`. */
  initialTemplate?: string;
  initialKind?: CountdownData["kind"];
  /** Ktorý typ je na stránke prvý (/odpocet vs /save-the-date). */
  primary?: CountdownData["kind"];
  /** Viditeľné šablóny v poradí a s odznakmi z /odpocet/admin. */
  catalog?: CatalogEntry[];
};

export default function Editor({ uiLang: initialUi, origin, product, edit, initialTemplate, initialKind, primary = "countdown", catalog = DEFAULT_CATALOG }: Props) {
  // Vlastné šablóny z adminu musí `templateById` poznať ešte pred prvým použitím.
  registerTemplates(catalog.flatMap((e) => (e.custom ? [e.custom] : [])));
  const router = useRouter();
  const [uiLang, setUiLang] = useState<UiLang>(initialUi);
  const t = UI[uiLang];
  const host = origin.replace(/^https?:\/\//, "");

  const [data, setData] = useState<CountdownData>(() => {
    if (edit) return edit.data;
    const kind = initialKind ?? primary;
    // Predvolená šablóna: prvá viditeľná daného typu z adminu.
    const firstOfKind = catalog.find((e) => (templateById(e.id)?.kind ?? "countdown") === kind)?.id;
    const fallback = firstOfKind ?? (kind === "save-the-date" ? "std-classic" : "botanical");
    const d = defaultData(initialUi as Lang, "Europe/Bratislava", initialTemplate && templateById(initialTemplate) ? initialTemplate : fallback);
    return initialTemplate && templateById(initialTemplate) && !initialKind ? d : { ...d, kind };
  });
  const [slug, setSlug] = useState(edit?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(edit));
  const [tab, setTab] = useState<Tab>(edit ? "content" : "templates");
  const [filter, setFilterState] = useState<TemplateFilter>("all");
  const [tplPage, setTplPage] = useState(0);
  const setFilter = (f: TemplateFilter) => {
    setFilterState(f);
    setTplPage(0);
  };
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ slug: string; token: string } | null>(null);
  const [mine, setMine] = useState<MineItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [contentLangTouched, setContentLangTouched] = useState(Boolean(edit));
  const [designMode, setDesignModeState] = useState<DesignMode>("template");
  const setDesignMode = (m: DesignMode) => {
    setDesignModeState(m);
    try {
      localStorage.setItem(designModeKey(primary), m);
    } catch {
      /* nič */
    }
  };
  const fileRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const stepsRef = useRef<HTMLDivElement>(null);
  const restored = useRef(false);

  // Časové pásmo prehliadača, rozpracovaný návrh a zoznam „mojich“ odpočtov.
  useEffect(() => {
    const id = setTimeout(() => {
      setMine(readMine());
      if (edit || restored.current) return;
      restored.current = true;
      try {
        const m = localStorage.getItem(designModeKey(primary)) as DesignMode | null;
        if (m && DESIGN_MODES.includes(m)) setDesignModeState(m);
      } catch {
        /* nič */
      }
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      let draft: { data?: CountdownData; slug?: string; slugTouched?: boolean } | null = null;
      try {
        draft = JSON.parse(localStorage.getItem(draftKey(primary)) ?? "null");
      } catch {
        /* nič */
      }
      if (draft?.data && !initialTemplate && !initialKind) {
        setData({ ...draft.data, timeZone: draft.data.timeZone || tz });
        if (draft.slugTouched && draft.slug) {
          setSlug(draft.slug);
          setSlugTouched(true);
        }
        setContentLangTouched(true);
      } else if (tz) {
        setData((d) => ({ ...d, timeZone: tz }));
      }
    }, 0);
    return () => clearTimeout(id);
  }, [edit, initialTemplate, initialKind, primary]);

  // Návrh sa priebežne ukladá, aby sa po zatvorení karty nestratil.
  useEffect(() => {
    if (edit || created || !restored.current) return;
    const id = setTimeout(() => {
      try {
        localStorage.setItem(draftKey(primary), JSON.stringify({ data, slug, slugTouched }));
      } catch {
        /* nič */
      }
    }, 400);
    return () => clearTimeout(id);
  }, [data, slug, slugTouched, edit, created, primary]);

  // Odkaz sa navrhuje z mien, kým ho používateľ neprepíše.
  const autoSlug = suggestSlug(data);
  const effectiveSlug = slugTouched ? slug : autoSlug;

  // Začiatok odkazu sa kontroluje len na klientovi — server za neho pridá náhodnú koncovku, takže je vždy voľný.
  const slugState = !slugTouched || !slug ? "idle" : slug.replace(/-+$/, "").length <= SLUG_PREFIX_MAX && SLUG_RE.test(slug.replace(/-+$/, "")) ? "ok" : "invalid";

  const set = <K extends keyof CountdownData>(key: K, value: CountdownData[K]) => setData((d) => ({ ...d, [key]: value }));
  const setStyle = <K extends keyof Style>(key: K, value: Style[K]) => setData((d) => ({ ...d, style: { ...d.style, [key]: value } }));

  const changeUi = (l: UiLang) => {
    setUiLang(l);
    if (!contentLangTouched) set("lang", l as Lang);
  };

  const applyTemplate = (id: string) => {
    const tpl = templateById(id);
    if (!tpl) return;
    setData((d) => ({ ...d, template: id, style: { ...tpl.style, focusY: d.style.focusY }, kind: tpl.kind ?? d.kind }));
  };

  // Viditeľné šablóny v poradí z adminu; prvý typ stránky ide na začiatok.
  const orderedTemplates = useMemo(() => {
    const list = catalog.flatMap((e) => {
      const tpl = templateById(e.id);
      return tpl ? [{ ...tpl, badge: e.badge }] : [];
    });
    return list.sort((a, b) => Number((b.kind ?? "countdown") === primary) - Number((a.kind ?? "countdown") === primary));
  }, [catalog, primary]);

  const surprise = () => {
    const pool = orderedTemplates.filter((x) => x.id !== data.template);
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)].id;
    applyTemplate(pick);
    // Prejdeme na stranu, kde vybraná šablóna je.
    const list = orderedTemplates.filter((x) => templateMatches(x, filter));
    const at = list.findIndex((x) => x.id === pick);
    if (at >= 0) setTplPage(Math.floor(at / TEMPLATES_PER_PAGE));
    else {
      setFilterState("all");
      setTplPage(Math.floor(orderedTemplates.findIndex((x) => x.id === pick) / TEMPLATES_PER_PAGE));
    }
  };

  const sampleNames = (d: CountdownData): CountdownData =>
    d.name1 || d.name2
      ? d
      : { ...d, name1: t.sampleName1, name2: t.sampleName2, place: d.place || t.samplePlace, date: d.date || isoInDays(128) };

  const previewData = useMemo(() => sampleNames(data), [data, t]); // eslint-disable-line react-hooks/exhaustive-deps

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(false);
    setUploading(true);
    try {
      const url = await uploadCountdownImage(file);
      setData((d) => ({
        ...d,
        image: url,
        // Pri fotke na pozadí treba stmavenie, aby bol text čitateľný.
        style: { ...d.style, overlay: WINDOW_LAYOUTS.includes(d.style.layout) ? d.style.overlay : Math.max(d.style.overlay, 0.35) },
      }));
    } catch {
      setPhotoError(true);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const errorText = (code: ActionError | string) => (t.errors as Record<string, string>)[code] ?? t.errors.generic;

  const save = async () => {
    setError(null);
    if (!data.name1.trim() && !data.name2.trim()) {
      setTab("content");
      return setError(t.errors.names);
    }
    if (!data.date) {
      setTab("content");
      return setError(t.errors.date);
    }
    setSaving(true);
    try {
      if (edit) {
        const r = await updateCountdownAction(edit.slug, edit.token, data);
        if (!r.ok) return setError(errorText(r.error));
        setSavedFlash(true);
        setTimeout(() => setSavedFlash(false), 2200);
        router.refresh();
      } else {
        const r = await createCountdownAction(data, slugTouched ? slug : "");
        if (!r.ok) {
          if (r.error === "slugTaken" || r.error === "slugInvalid") setTab("content");
          return setError(errorText(r.error));
        }
        saveMine({ slug: r.slug, token: r.token, title: namesText(data), date: data.date, createdAt: nowMs() });
        try {
          localStorage.removeItem(draftKey(primary));
        } catch {
          /* nič */
        }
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
    if (!edit || !confirm(t.deleteConfirm)) return;
    const r = await deleteCountdownAction(edit.slug, edit.token);
    if (!r.ok) return setError(errorText(r.error));
    removeMine(edit.slug);
    router.push("/save-the-date");
  };

  const eventAtIso = data.date ? eventInstant(data.date, data.time, data.timeZone).toISOString() : null;

  /* ----------------------------------------------------------- */

  const nav = (
    <nav className="max-w-7xl mx-auto w-full flex items-center justify-between gap-3 px-4 sm:px-6 py-4">
      <Link href={WEDDING_SITE_READY ? "/" : "/save-the-date"} className="font-serif text-xl tracking-wide text-slate-900">
        {product}
      </Link>
      <label className="flex items-center gap-2 text-sm text-slate-600">
        <span className="sr-only">{t.uiLang}</span>
        <select
          value={uiLang}
          onChange={(e) => changeUi(e.target.value as UiLang)}
          className="min-h-11 rounded-full border border-slate-200 bg-white/80 px-3 text-sm"
        >
          {UI_LANGS.map((l) => (
            <option key={l} value={l}>
              {LANG_FLAGS[l]} {LANG_LABELS[l]}
            </option>
          ))}
        </select>
      </label>
    </nav>
  );



  const filteredTemplates = orderedTemplates.filter((x) => templateMatches(x, filter));
  const pageCount = Math.max(1, Math.ceil(filteredTemplates.length / TEMPLATES_PER_PAGE));
  const currentPage = Math.min(tplPage, pageCount - 1);
  const pagedTemplates = filteredTemplates.slice(currentPage * TEMPLATES_PER_PAGE, (currentPage + 1) * TEMPLATES_PER_PAGE);

  // Šablóna ide ako sprievodca po krokoch: Šablóna → Obsah → Fotka → Dizajn → uložiť.
  const tabs: [Tab, string, string][] = [
    ["templates", t.tabTemplates, "✨"],
    ["content", t.tabContent, "✍️"],
    ["photo", t.tabPhoto, "📷"],
    ["design", t.tabDesign, "🎨"],
  ];
  const stepIndex = tabs.findIndex(([id]) => id === tab);
  const nextStep = tabs[stepIndex + 1];
  const prevStep = tabs[stepIndex - 1];
  const goStep = (id: Tab) => {
    setTab(id);
    // Na mobile je začiatok karty často nad obrazovkou — vráť sa na začiatok kroku.
    requestAnimationFrame(() => {
      const top = stepsRef.current?.getBoundingClientRect().top ?? 0;
      if (top < 0) stepsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };
  const goNext = () => {
    if (!nextStep) return save();
    if (tab === "content") {
      if (!data.name1.trim() && !data.name2.trim()) return setError(t.errors.names);
      if (!data.date) return setError(t.errors.date);
    }
    setError(null);
    goStep(nextStep[0]);
  };

  const saveButton = (
    <button
      type="button"
      onClick={save}
      disabled={saving || uploading}
      className="w-full inline-flex items-center justify-center gap-2 min-h-12 px-6 rounded-full bg-brand-600 text-white font-medium shadow-lg shadow-brand-600/25 hover:bg-brand-700 active:scale-[0.98] transition disabled:opacity-60"
    >
      {saving ? t.saving : savedFlash ? t.saved : edit ? t.saveChanges : t.save}
    </button>
  );

  return (
    <main className="flex-1 bg-gradient-to-b from-rose-50 via-white to-sky-50 pb-24 lg:pb-0">
      {nav}

      {!edit && <Hero t={t} lang={uiLang} primary={primary} onStart={() => editorRef.current?.scrollIntoView({ behavior: "smooth" })} />}

      <section ref={editorRef} id="editor" className="editor-zoom max-w-7xl mx-auto px-4 sm:px-6 pb-16 scroll-mt-4">
        {edit && (
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-serif text-3xl text-slate-900">{t.editTitle}</h1>
              <p className="text-sm text-slate-500 mt-1">
                {host}/save-the-date/{edit.slug} · {edit.views} {t.views}
              </p>
            </div>
            <Link
              href={`/save-the-date/${edit.slug}`}
              className="inline-flex items-center min-h-11 px-5 rounded-full bg-white border border-slate-200 text-slate-800 text-sm font-medium hover:bg-slate-50"
            >
              {t.view} →
            </Link>
          </div>
        )}

        {!edit && (
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap rounded-full bg-white border border-slate-200 p-1 shadow-sm" role="tablist">
              {DESIGN_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={designMode === m}
                  onClick={() => setDesignMode(m)}
                  className={`min-h-11 px-4 rounded-full text-sm font-medium transition ${designMode === m ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
                >
                  {m === "template" ? `✨ ${t.designTemplate}` : m === "blocks" ? `▤ ${t.customBlocks}` : `🖼 ${t.customCanvas}`}
                </button>
              ))}
            </div>
            {designMode !== "template" && <p className="text-sm text-slate-500 basis-full">{t.customText}</p>}
          </div>
        )}

        {!edit && designMode !== "template" ? (
          <CustomEditor
            key={designMode}
            embedded
            mode={designMode}
            kind={primary}
            initialData={data}
            uiLang={uiLang}
            origin={origin}
            product={product}
          />
        ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_440px] xl:grid-cols-[minmax(0,1fr)_540px] items-start">
          {/* Ovládanie */}
          <div className="min-w-0 rounded-[28px] bg-white/90 backdrop-blur border border-slate-200/80 shadow-xl shadow-slate-900/5 overflow-clip">
            <div ref={stepsRef} className="scroll-mt-4 p-3 sm:p-4 border-b border-slate-100 flex flex-wrap items-center gap-3 justify-between">
              <Segmented
                value={data.kind}
                onChange={(v) => set("kind", v)}
                options={
                  primary === "save-the-date"
                    ? [
                        ["save-the-date", `💌 ${t.kindStd}`],
                        ["countdown", `⏳ ${t.kindCountdown}`],
                      ]
                    : [
                        ["countdown", `⏳ ${t.kindCountdown}`],
                        ["save-the-date", `💌 ${t.kindStd}`],
                      ]
                }
              />
              <div className="flex items-center gap-1 overflow-x-auto cd-scroll" role="tablist" aria-label={t.stepLabel}>
                {tabs.map(([id, label], i) => {
                  const current = tab === id;
                  const done = i < stepIndex;
                  return (
                    <div key={id} className="flex items-center gap-1 shrink-0">
                      {i > 0 && <span aria-hidden="true" className={`h-px w-3 sm:w-5 ${i <= stepIndex ? "bg-slate-900" : "bg-slate-200"}`} />}
                      <button
                        type="button"
                        role="tab"
                        aria-selected={current}
                        onClick={() => goStep(id)}
                        className={`inline-flex items-center gap-2 min-h-11 pl-1.5 ${current ? "pr-3.5" : "pr-1.5 sm:pr-3.5"} rounded-full text-sm font-medium transition ${
                          current ? "bg-slate-900 text-white" : done ? "text-slate-900 hover:bg-slate-100" : "text-slate-500 hover:bg-slate-100"
                        }`}
                      >
                        <span
                          className={`size-7 grid place-items-center rounded-full text-xs font-semibold ${
                            current ? "bg-white text-slate-900" : done ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {done ? "✓" : i + 1}
                        </span>
                        <span className={current ? "" : "hidden sm:inline"}>{label}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-4 sm:p-6">
              {tab === "templates" && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <p className="text-sm text-slate-500">{t.templatesHint}</p>
                    <button
                      type="button"
                      onClick={surprise}
                      className="inline-flex items-center gap-2 min-h-11 px-4 rounded-full bg-gradient-to-r from-fuchsia-500 to-amber-400 text-white text-sm font-medium shadow hover:opacity-90 active:scale-95 transition"
                    >
                      🎲 {t.surprise}
                    </button>
                  </div>
                  <div className="flex gap-2 overflow-x-auto cd-scroll pb-1 mb-4">
                    {(Object.keys(t.templateFilters) as TemplateFilter[]).map((f) => (
                      <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>
                        {t.templateFilters[f]}{" "}
                        <span className="opacity-50 tabular-nums">{orderedTemplates.filter((x) => templateMatches(x, f)).length}</span>
                      </Chip>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                    {pagedTemplates.map((tpl) => {
                      const active = data.template === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => applyTemplate(tpl.id)}
                          className={`group text-left rounded-2xl p-1.5 transition ${active ? "bg-brand-100 ring-2 ring-brand-500" : "hover:bg-slate-100"}`}
                          aria-pressed={active}
                        >
                          <div className="relative">
                            <Poster
                              demo
                              data={sampleNames({ ...data, style: { ...tpl.style }, kind: tpl.kind ?? data.kind, template: tpl.id })}
                              className="rounded-xl shadow-md group-hover:shadow-lg transition"
                            />
                            {tpl.badge && (
                              <span className="absolute top-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-700 shadow">
                                {BADGE_ICON[tpl.badge]} {tpl.badge}
                              </span>
                            )}
                          </div>
                          <div className="px-1 pt-2 pb-0.5 text-sm font-medium text-slate-800">{tpl.name}</div>
                        </button>
                      );
                    })}
                  </div>
                  {pageCount > 1 && (
                    <nav className="mt-5 flex flex-wrap items-center justify-center gap-1" aria-label={t.tabTemplates}>
                      <PageBtn label="‹" disabled={currentPage === 0} onClick={() => setTplPage(currentPage - 1)} />
                      {Array.from({ length: pageCount }, (_, i) => (
                        <PageBtn key={i} label={String(i + 1)} active={i === currentPage} onClick={() => setTplPage(i)} />
                      ))}
                      <PageBtn label="›" disabled={currentPage === pageCount - 1} onClick={() => setTplPage(currentPage + 1)} />
                    </nav>
                  )}
                </div>
              )}

              {tab === "content" && (
                <div className="grid gap-5">
                  <div className="grid gap-3 sm:grid-cols-[1fr_96px_1fr] items-end">
                    <Field label={t.name1}>
                      <input
                        value={data.name1}
                        maxLength={LIMITS.name}
                        onChange={(e) => set("name1", e.target.value)}
                        placeholder={t.sampleName1}
                        className={input}
                      />
                    </Field>
                    <Field label={t.joiner}>
                      <input
                        value={data.joiner}
                        maxLength={LIMITS.joiner}
                        onChange={(e) => set("joiner", e.target.value)}
                        list="cd-joiners"
                        className={`${input} text-center`}
                      />
                      <datalist id="cd-joiners">
                        {["&", "+", "♥", "a", "and", "und", "i", "és", "et", "y", "e", "і"].map((j) => (
                          <option key={j} value={j} />
                        ))}
                      </datalist>
                    </Field>
                    <Field label={t.name2}>
                      <input
                        value={data.name2}
                        maxLength={LIMITS.name}
                        onChange={(e) => set("name2", e.target.value)}
                        placeholder={t.sampleName2}
                        className={input}
                      />
                    </Field>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label={t.date}>
                      <input type="date" value={data.date} onChange={(e) => set("date", e.target.value)} className={input} />
                    </Field>
                    <Field label={t.time} hint={t.optional}>
                      <input type="time" value={data.time} onChange={(e) => set("time", e.target.value)} className={input} />
                    </Field>
                  </div>

                  <Field label={t.place} hint={t.optional}>
                    <input
                      value={data.place}
                      maxLength={LIMITS.place}
                      onChange={(e) => set("place", e.target.value)}
                      placeholder={t.placePh}
                      className={input}
                    />
                  </Field>

                  <Field label={t.message} hint={`${data.message.length}/${LIMITS.message}`}>
                    <textarea
                      value={data.message}
                      maxLength={LIMITS.message}
                      rows={2}
                      onChange={(e) => set("message", e.target.value)}
                      placeholder={t.messagePh}
                      className={`${input} py-3 resize-none`}
                    />
                  </Field>

                  <Field label={t.contentLang} hint={t.contentLangHint}>
                    <div className="flex flex-wrap gap-2">
                      {LANGS.map((l) => (
                        <Chip
                          key={l}
                          active={data.lang === l}
                          onClick={() => {
                            set("lang", l);
                            setContentLangTouched(true);
                          }}
                        >
                          {LANG_FLAGS[l]} {LANG_LABELS[l]}
                        </Chip>
                      ))}
                    </div>
                  </Field>

                  {!edit && (
                    <Field label={t.link} hint={t.linkHint}>
                      <div className="flex items-stretch rounded-2xl border border-slate-200 bg-white focus-within:ring-2 focus-within:ring-brand-400 overflow-hidden">
                        <span className="hidden sm:flex items-center pl-4 pr-1 text-sm text-slate-400 whitespace-nowrap">{host}/save-the-date/</span>
                        <input
                          value={effectiveSlug}
                          onChange={(e) => {
                            setSlugTouched(true);
                            setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-{2,}/g, "-").slice(0, SLUG_PREFIX_MAX));
                          }}
                          placeholder="ema-adam"
                          className="flex-1 min-w-0 min-h-12 px-3 sm:px-1 text-base sm:text-sm outline-none bg-transparent"
                        />
                        <span className="flex items-center pr-4 text-sm text-slate-400 whitespace-nowrap" aria-hidden="true">
                          -xxxxxx {slugState === "invalid" ? "⚠️" : ""}
                        </span>
                      </div>
                      {slugState === "invalid" && <p className="text-xs text-amber-700 mt-1.5">{t.errors.slugInvalid}</p>}
                    </Field>
                  )}
                </div>
              )}

              {tab === "design" && <DesignTab t={t} data={data} setStyle={setStyle} onReset={() => applyTemplate(data.template)} />}

              {tab === "photo" && (
                <div className="grid gap-5">
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="w-28 h-28 rounded-2xl overflow-hidden bg-slate-100 grid place-items-center text-3xl text-slate-400 border border-slate-200">
                      {data.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={data.image} alt="" className="w-full h-full object-cover" style={{ objectPosition: `50% ${data.style.focusY}%` }} />
                      ) : (
                        "📷"
                      )}
                    </div>
                    <div className="flex flex-col gap-2">
                      <input
                        ref={fileRef}
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        id="cd-photo"
                        onChange={(e) => onFile(e.target.files?.[0])}
                      />
                      <label
                        htmlFor="cd-photo"
                        className="cursor-pointer inline-flex items-center justify-center gap-2 min-h-11 px-5 rounded-full bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
                      >
                        {uploading ? t.uploading : data.image ? t.photoChange : t.photoUpload}
                      </label>
                      {data.image && (
                        <button type="button" onClick={() => set("image", null)} className="text-sm text-rose-600 hover:underline text-left">
                          {t.photoRemove}
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-slate-500">{t.photoHint}</p>
                  {photoError && <p className="text-sm text-rose-600">{t.photoError}</p>}

                  <Field label={t.layout} hint={t.photoLayoutHint}>
                    <div className="flex flex-wrap gap-2">
                      {LAYOUTS.map((l) => (
                        <Chip key={l} active={data.style.layout === l} onClick={() => setStyle("layout", l)}>
                          {LAYOUT_ICONS[l]} {t.layouts[l]}
                        </Chip>
                      ))}
                    </div>
                  </Field>

                  {data.image && (
                    <>
                      {!WINDOW_LAYOUTS.includes(data.style.layout) && (
                        <Range label={t.overlay} value={data.style.overlay} min={0} max={0.9} step={0.05} onChange={(v) => setStyle("overlay", v)} format={(v) => `${Math.round(v * 100)} %`} />
                      )}
                      <Range label={t.focus} value={data.style.focusY} min={0} max={100} step={1} onChange={(v) => setStyle("focusY", v)} format={(v) => `${Math.round(v)} %`} />
                    </>
                  )}
                </div>
              )}

              {error && <p className="mt-5 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">{error}</p>}

              {/* Navigácia sprievodcu */}
              <div className={`mt-6 -mx-4 sm:-mx-6 -mb-4 sm:-mb-6 px-4 sm:px-6 py-4 border-t border-slate-100 bg-white/95 backdrop-blur lg:sticky lg:bottom-0 lg:z-10 rounded-b-[28px] ${prevStep ? "flex" : "hidden lg:flex"} items-center justify-between gap-3`}>
                {prevStep ? (
                  <button type="button" onClick={() => goStep(prevStep[0])} className="min-h-12 px-5 rounded-full text-slate-600 font-medium hover:bg-slate-100">
                    ← {t.stepBack}
                  </button>
                ) : (
                  <span />
                )}
                {nextStep ? (
                  <button
                    type="button"
                    onClick={goNext}
                    className="hidden lg:inline-flex items-center gap-2 min-h-12 px-6 rounded-full bg-slate-900 text-white font-medium shadow-lg shadow-slate-900/15 hover:bg-slate-800 active:scale-[0.98] transition"
                  >
                    {t.stepNext}: {nextStep[1]} →
                  </button>
                ) : (
                  <div className="hidden lg:block w-full max-w-xs">{saveButton}</div>
                )}
              </div>
            </div>
          </div>

          {/* Náhľad (počítač) */}
          <aside className="hidden lg:flex flex-col gap-4 sticky top-6">
            <div className="text-xs uppercase tracking-[0.25em] text-slate-400 text-center">{t.preview}</div>
            {/* Čo najväčší náhľad, ale celý aj s tlačidlom na obrazovke. */}
            <div className="mx-auto w-full" style={{ maxWidth: "calc((var(--evh, 100vh) - 170px) * 0.8)" }}>
              <Poster data={previewData} className="shadow-2xl shadow-black/15 rounded-2xl" />
            </div>
            {saveButton}
            {edit && (
              <button type="button" onClick={remove} className="text-sm text-rose-600 hover:underline">
                {t.deleteCd}
              </button>
            )}
          </aside>
        </div>
        )}

        {edit && (
          <div className="mt-10 max-w-3xl">
            <OwnerPanel t={t} slug={edit.slug} token={edit.token} origin={origin} data={data} eventAtIso={eventAtIso} />
            <button type="button" onClick={remove} className="lg:hidden mt-6 text-sm text-rose-600 hover:underline">
              {t.deleteCd}
            </button>
          </div>
        )}

        {!edit && mine.length > 0 && <Mine t={t} items={mine} host={host} />}
      </section>

      {!edit && <HowItWorks t={t} />}
      {!edit && <Faq t={t} />}
      {!edit && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-20">
          <Upsell t={t} product={product} />
        </div>
      )}

      {/* Spodná lišta (mobil) */}
      <div className={`${designMode !== "template" && !edit ? "hidden" : "lg:hidden"} fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/90 backdrop-blur px-4 py-3 flex gap-3`} style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <button
          type="button"
          onClick={() => setPreviewOpen(true)}
          className="shrink-0 inline-flex items-center gap-2 min-h-12 px-5 rounded-full bg-white border border-slate-200 text-slate-800 font-medium"
        >
          👁 {t.preview}
        </button>
        <div className="flex-1">
          {nextStep && !edit ? (
            <button
              type="button"
              onClick={goNext}
              className="w-full inline-flex items-center justify-center gap-2 min-h-12 px-6 rounded-full bg-slate-900 text-white font-medium shadow-lg shadow-slate-900/20 active:scale-[0.98] transition"
            >
              {t.stepNext}: {nextStep[1]} →
            </button>
          ) : (
            saveButton
          )}
        </div>
      </div>

      {previewOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center p-5"
          onClick={() => setPreviewOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md" style={{ maxWidth: "min(28rem, calc((100svh - 120px) * 0.8))" }} onClick={(e) => e.stopPropagation()}>
            <Poster data={previewData} className="shadow-2xl rounded-2xl" />
          </div>
          <button type="button" className="mt-5 min-h-11 px-6 rounded-full bg-white text-slate-900 font-medium" onClick={() => setPreviewOpen(false)}>
            ✕
          </button>
        </div>
      )}
    </main>
  );
}

/* ---------------------------------------------------------------- */

/** Mimo komponentu — React Compiler inak považuje volanie za nečisté počas renderu. */
const nowMs = () => Date.now();

const input =
  "w-full min-h-12 rounded-2xl border border-slate-200 bg-white px-4 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-brand-400 focus:border-transparent";

const LAYOUT_ICONS: Record<string, string> = { center: "▣", editorial: "▤", top: "▀", arch: "⌓", circle: "◯", polaroid: "▢" };

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="block min-w-0">
      <div className="flex items-baseline justify-between gap-3 mb-1.5">
        <span className="text-sm font-medium text-slate-700">{label}</span>
        {hint && <span className="text-xs text-slate-400 text-right">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function PageBtn({ label, onClick, active, disabled }: { label: string; onClick: () => void; active?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-current={active ? "page" : undefined}
      className={`min-w-10 min-h-10 px-3 rounded-full text-sm tabular-nums transition disabled:opacity-30 ${
        active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
      }`}
    >
      {label}
    </button>
  );
}

function Chip({ active, onClick, children, style }: { active: boolean; onClick: () => void; children: ReactNode; style?: React.CSSProperties }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      style={style}
      className={`shrink-0 min-h-11 px-3.5 rounded-full text-sm border transition ${
        active ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
      }`}
    >
      {children}
    </button>
  );
}

function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="inline-flex rounded-full bg-slate-100 p-1">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          aria-pressed={value === v}
          className={`min-h-10 px-4 rounded-full text-sm font-medium transition ${value === v ? "bg-white shadow text-slate-900" : "text-slate-500 hover:text-slate-800"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Range({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
}) {
  return (
    <label className="block">
      <div className="flex justify-between text-sm mb-1.5">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="text-slate-500 tabular-nums">{format(value)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-brand-600 h-8"
      />
    </label>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-2 pr-3 min-w-0">
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-9 h-9 shrink-0 rounded-xl border-0 bg-transparent cursor-pointer p-0"
      />
      <span className="min-w-0">
        <span className="block text-xs text-slate-500">{label}</span>
        <span className="block text-sm font-mono text-slate-800 uppercase">{value}</span>
      </span>
    </label>
  );
}

function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

function DesignTab({
  t,
  data,
  setStyle,
  onReset,
}: {
  t: (typeof UI)[UiLang];
  data: CountdownData;
  setStyle: <K extends keyof Style>(key: K, value: Style[K]) => void;
  onReset: () => void;
}) {
  const s = data.style;
  const sample = data.name1 || data.name2 ? namesText(data) : `${t.sampleName1} & ${t.sampleName2}`;
  return (
    <div className="grid gap-7">
      <Section
        title={t.colors}
        right={
          templateById(data.template) && (
            <button type="button" onClick={onReset} className="text-xs text-slate-500 hover:text-slate-900 underline underline-offset-2">
              ↺ {t.resetTemplate}
            </button>
          )
        }
      >
        <div className="flex gap-2 overflow-x-auto cd-scroll pb-1" aria-label={t.palettes}>
          {PALETTES.map(([bg, bg2, text, accent], i) => (
            <button
              key={i}
              type="button"
              title={t.palettes}
              onClick={() => {
                setStyle("bg", bg);
                setStyle("bg2", bg2);
                setStyle("text", text);
                setStyle("accent", accent);
              }}
              className="shrink-0 w-12 h-12 rounded-full border border-slate-200 shadow-sm relative overflow-hidden hover:scale-105 transition"
              style={{ background: bg2 ? `linear-gradient(160deg, ${bg}, ${bg2})` : bg }}
            >
              <span className="absolute right-1.5 bottom-1.5 w-3.5 h-3.5 rounded-full border border-white/70" style={{ background: accent }} />
              <span className="absolute left-2 top-2 w-2.5 h-2.5 rounded-full" style={{ background: text }} />
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <ColorField label={t.bg} value={s.bg} onChange={(v) => setStyle("bg", v)} />
          {s.bg2 ? (
            <ColorField label={t.bg2} value={s.bg2} onChange={(v) => setStyle("bg2", v)} />
          ) : (
            <button
              type="button"
              onClick={() => setStyle("bg2", s.accent)}
              className="rounded-2xl border border-dashed border-slate-300 text-sm text-slate-500 hover:border-slate-500 min-h-[54px]"
            >
              + {t.gradient}
            </button>
          )}
          <ColorField label={t.text} value={s.text} onChange={(v) => setStyle("text", v)} />
          <ColorField label={t.accent} value={s.accent} onChange={(v) => setStyle("accent", v)} />
        </div>
        {s.bg2 && (
          <button type="button" onClick={() => setStyle("bg2", null)} className="justify-self-start text-xs text-slate-500 hover:text-slate-900">
            ✕ {t.gradient}
          </button>
        )}
      </Section>

      <Section title={t.typography}>
        <div>
          <div className="text-sm font-medium text-slate-700 mb-2">{t.nameFont}</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-72 overflow-y-auto cd-scroll pr-1">
            {FONTS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStyle("nameFont", f.id)}
                aria-pressed={s.nameFont === f.id}
                className={`text-left rounded-2xl border px-3 py-2.5 transition ${s.nameFont === f.id ? "border-slate-900 ring-1 ring-slate-900 bg-slate-50" : "border-slate-200 hover:border-slate-400 bg-white"}`}
              >
                <span
                  className="block truncate text-slate-900"
                  style={{ fontFamily: fontFamily(f.id), fontSize: `${Math.round(20 * f.optical)}px`, lineHeight: 1.25, textTransform: s.uppercase ? "uppercase" : "none" }}
                >
                  {sample}
                </span>
                <span className="block text-[11px] text-slate-400 mt-0.5">{f.label}</span>
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-2">{t.bodyFont}</span>
          <select value={s.bodyFont} onChange={(e) => setStyle("bodyFont", e.target.value)} className={input} style={{ fontFamily: fontFamily(s.bodyFont) }}>
            {FONTS.filter((f) => f.kind !== "script").map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        <div className="grid sm:grid-cols-2 gap-4">
          <Range label={t.nameSize} value={s.nameScale} min={0.6} max={1.6} step={0.05} onChange={(v) => setStyle("nameScale", v)} format={(v) => `${Math.round(v * 100)} %`} />
          <Range label={t.textSize} value={s.textScale} min={0.8} max={1.3} step={0.05} onChange={(v) => setStyle("textScale", v)} format={(v) => `${Math.round(v * 100)} %`} />
        </div>
        <Toggle label={t.uppercase} checked={s.uppercase} onChange={(v) => setStyle("uppercase", v)} />
        <div>
          <div className="text-sm font-medium text-slate-700 mb-2">{t.dateStyle}</div>
          <div className="flex flex-wrap gap-2">
            {DATE_STYLES.map((d) => (
              <Chip key={d} active={s.dateStyle === d} onClick={() => setStyle("dateStyle", d)}>
                {t.dateStyles[d]}
              </Chip>
            ))}
          </div>
        </div>
      </Section>

      <Section title={t.layout}>
        <div className="flex flex-wrap gap-2">
          {LAYOUTS.map((l) => (
            <Chip key={l} active={s.layout === l} onClick={() => setStyle("layout", l)}>
              {LAYOUT_ICONS[l]} {t.layouts[l]}
            </Chip>
          ))}
        </div>
      </Section>

      {data.kind !== "save-the-date" && (
      <Section title={t.digits}>
        <div className="flex flex-wrap gap-2">
          {DIGITS.map((d) => (
            <Chip key={d} active={s.digits === d} onClick={() => setStyle("digits", d)}>
              {t.digitStyles[d]}
            </Chip>
          ))}
        </div>
        {s.digits !== "days" && <Toggle label={t.showSeconds} checked={s.showSeconds} onChange={(v) => setStyle("showSeconds", v)} />}
      </Section>
      )}

      <Section title={t.frame}>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {FRAMES.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setStyle("frame", f)}
              aria-pressed={s.frame === f}
              className={`rounded-2xl border p-2 transition ${s.frame === f ? "border-slate-900 ring-1 ring-slate-900" : "border-slate-200 hover:border-slate-400"}`}
            >
              <FramePreview frame={f} />
              <span className="block text-[11px] text-slate-600 mt-1.5 text-center">{t.frames[f]}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title={t.ornament}>
        <div className="flex flex-wrap gap-2">
          {ORNAMENTS.map((o) => (
            <Chip key={o} active={s.ornament === o} onClick={() => setStyle("ornament", o)}>
              {ORNAMENT_ICONS[o]} {t.ornaments[o]}
            </Chip>
          ))}
        </div>
      </Section>
    </div>
  );
}

const ORNAMENT_ICONS: Record<string, string> = {
  none: "∅", leaves: "🌿", flowers: "🌸", stars: "⭐", hearts: "💕", confetti: "🎉", rings: "💍", sparkle: "✨", waves: "🌊", petals: "🌺", dots: "⚪",
};

function FramePreview({ frame }: { frame: string }) {
  const c = "#334155";
  const box = "absolute inset-[5px]";
  return (
    <span className="relative block mx-auto w-10 h-12 rounded-md bg-slate-50">
      {frame === "thin" && <span className={box} style={{ border: `1px solid ${c}` }} />}
      {frame === "double" && <span className={box} style={{ border: `3px double ${c}` }} />}
      {frame === "inset" && (
        <>
          <span className="absolute inset-[4px]" style={{ border: `1px solid ${c}` }} />
          <span className="absolute inset-[7px]" style={{ border: `1px solid ${c}`, opacity: 0.5 }} />
        </>
      )}
      {frame === "rounded" && <span className={box} style={{ border: `1.5px solid ${c}`, borderRadius: 6 }} />}
      {frame === "dashed" && <span className={box} style={{ border: `1.5px dashed ${c}`, borderRadius: 2 }} />}
      {frame === "arch" && <span className={box} style={{ border: `1px solid ${c}`, borderRadius: "16px 16px 2px 2px" }} />}
      {frame === "corners" && (
        <>
          <span className="absolute top-[5px] left-[5px] w-2.5 h-2.5" style={{ borderTop: `2px solid ${c}`, borderLeft: `2px solid ${c}` }} />
          <span className="absolute top-[5px] right-[5px] w-2.5 h-2.5" style={{ borderTop: `2px solid ${c}`, borderRight: `2px solid ${c}` }} />
          <span className="absolute bottom-[5px] left-[5px] w-2.5 h-2.5" style={{ borderBottom: `2px solid ${c}`, borderLeft: `2px solid ${c}` }} />
          <span className="absolute bottom-[5px] right-[5px] w-2.5 h-2.5" style={{ borderBottom: `2px solid ${c}`, borderRight: `2px solid ${c}` }} />
        </>
      )}
      {frame === "deco" && (
        <>
          <span className="absolute inset-[4px]" style={{ border: `1px solid ${c}` }} />
          <span className="absolute inset-[7px]" style={{ border: `1px solid ${c}`, opacity: 0.5 }} />
          <span className="absolute top-[1px] left-1/2 -translate-x-1/2 w-1.5 h-1.5 rotate-45" style={{ background: c }} />
          <span className="absolute bottom-[1px] left-1/2 -translate-x-1/2 w-1.5 h-1.5 rotate-45" style={{ background: c }} />
        </>
      )}
    </span>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 min-h-11 cursor-pointer">
      <span className="text-sm text-slate-700">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-12 h-7 rounded-full transition ${checked ? "bg-brand-600" : "bg-slate-300"}`}
      >
        <span className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${checked ? "left-6" : "left-1"}`} />
      </button>
    </label>
  );
}

/* ---------------------------------------------------------------- */

function Hero({ t, lang, primary, onStart }: { t: (typeof UI)[UiLang]; lang: Lang; primary: CountdownData["kind"]; onStart: () => void }) {
  const std = primary === "save-the-date";
  const demo = (tpl: string, n1: string, n2: string): CountdownData => ({
    ...defaultData("en"),
    lang: "en",
    name1: n1,
    name2: n2,
    date: "2027-06-12",
    place: t.samplePlace,
    template: tpl,
    style: { ...templateById(tpl)!.style },
    kind: templateById(tpl)!.kind ?? "countdown",
  });
  const withLang = (d: CountdownData): CountdownData => ({ ...d, lang });

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-12 pb-14 grid gap-10 lg:grid-cols-[1.05fr_1fr] items-center">
      <div className="text-center lg:text-left">
        <p className="inline-flex items-center gap-2 rounded-full bg-white/80 border border-rose-100 px-3 py-1 text-xs font-medium uppercase tracking-[0.2em] text-rose-600 shadow-sm">
          💍 {t.heroKicker}
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl text-slate-900 mt-5 leading-[1.05]">{std ? t.heroTitleStd : t.heroTitle}</h1>
        <p className="mt-5 text-lg text-slate-600 leading-relaxed max-w-xl mx-auto lg:mx-0">{t.heroText}</p>
        <div className="mt-6 flex flex-wrap gap-2 justify-center lg:justify-start">
          {t.heroFeatures.map((f) => (
            <span key={f} className="rounded-full bg-white border border-slate-200 px-3 py-1.5 text-sm text-slate-700 shadow-sm">
              {f}
            </span>
          ))}
        </div>
        <button
          type="button"
          onClick={onStart}
          className="mt-8 inline-flex items-center gap-2 min-h-12 px-7 rounded-full bg-slate-900 text-white font-medium shadow-xl shadow-slate-900/20 hover:bg-slate-800 active:scale-95 transition"
        >
          {t.heroCta} <span aria-hidden="true">→</span>
        </button>
        <p className="mt-3 text-xs text-slate-400">{t.free}</p>
      </div>

      <div className="relative h-[300px] sm:h-[460px] max-w-[520px] w-full mx-auto" aria-hidden="true">
        <div className="absolute left-0 top-10 w-[46%] -rotate-6">
          <Poster demo data={withLang(demo(std ? "std-night" : "midnight", t.sampleName1, t.sampleName2))} className="shadow-2xl rounded-2xl" />
        </div>
        <div className="absolute right-0 top-10 w-[46%] rotate-6">
          <Poster demo data={withLang(demo(std ? "std-polaroid" : "polaroid", t.sampleName1, t.sampleName2))} className="shadow-2xl rounded-2xl" />
        </div>
        <div className="absolute left-1/2 top-0 w-[52%] -translate-x-1/2 z-10">
          <Poster demo data={withLang(demo(std ? "std-floral" : "dream", t.sampleName1, t.sampleName2))} className="shadow-2xl rounded-2xl" />
        </div>
      </div>
    </section>
  );
}

function HowItWorks({ t }: { t: (typeof UI)[UiLang] }) {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
      <h2 className="font-serif text-3xl text-slate-900 text-center">{t.howTitle}</h2>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {t.how.map(([title, text], i) => (
          <div key={title} className="rounded-3xl bg-white/80 border border-slate-200 p-6 shadow-sm">
            <span className="inline-grid place-items-center w-10 h-10 rounded-full bg-slate-900 text-white font-medium">{i + 1}</span>
            <h3 className="font-serif text-xl text-slate-900 mt-4">{title}</h3>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}


/** Časté otázky — viditeľný text pre ľudí aj vyhľadávače (rovnaké ako FAQ v JSON-LD). */
function Faq({ t }: { t: (typeof UI)[UiLang] }) {
  return (
    <section className="max-w-3xl mx-auto px-4 sm:px-6 pb-16">
      <h2 className="font-serif text-3xl text-slate-900 text-center">{t.faqTitle}</h2>
      <div className="mt-8 grid gap-3">
        {t.faq.map(([q, a]) => (
          <details key={q} className="group rounded-2xl bg-white/80 border border-slate-200 px-5 py-4 shadow-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-slate-900 [&::-webkit-details-marker]:hidden">
              <h3>{q}</h3>
              <span className="text-xl text-slate-400 transition-transform group-open:rotate-45" aria-hidden="true">+</span>
            </summary>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Mine({ t, items, host }: { t: (typeof UI)[UiLang]; items: MineItem[]; host: string }) {
  return (
    <div className="mt-10">
      <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400 mb-3">{t.mine}</h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {items.map((m) => (
          <li key={m.slug} className="flex items-center justify-between gap-3 rounded-2xl bg-white border border-slate-200 px-4 py-3">
            <span className="min-w-0">
              <span className="block font-medium text-slate-900 truncate">{m.title || m.slug}</span>
              <span className="block text-xs text-slate-400 truncate">
                {host}/save-the-date/{m.slug}
              </span>
            </span>
            <span className="flex gap-2 shrink-0">
              <Link href={`/save-the-date/${m.slug}`} className="text-sm text-slate-600 hover:text-slate-900">
                {t.view}
              </Link>
              <Link href={`/save-the-date/${m.slug}/upravit?k=${encodeURIComponent(m.token)}`} className="text-sm font-medium text-brand-700 hover:underline">
                {t.edit}
              </Link>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
