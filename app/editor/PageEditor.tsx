"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type MouseEvent } from "react";
import { useRouter } from "next/navigation";

import { resetPage, savePage } from "@/app/actions/main-page";
import PageBlocks from "@/app/components/PageBlocks";
import ConfirmDialog from "@/app/guests/ConfirmDialog";
import {
  ANIMATION_LABELS,
  BACKGROUNDS,
  BACKGROUND_LABELS,
  BLOCK_TEMPLATES,
  CARD_VARIANT_LABELS,
  ELEMENT_LABELS,
  HEADING_SIZE_LABELS,
  PADDING_LABELS,
  TEXT_SIZE_LABELS,
  WAVE_LABELS,
  WIDTH_LABELS,
  blockAnchor,
  defaultPage,
  newElement,
  newId,
  type BlockStyle,
  type CardItem,
  type ElementType,
  type PageBlock,
  type PageContent,
  type PageElement,
  type ScheduleDay,
  type Swatch,
} from "@/app/lib/page-blocks";

import {
  AreaField,
  Label,
  Panel,
  RowButtons,
  Section,
  SelectField,
  TextField,
  addButton,
  iconButton,
  inputClass,
  move,
  removeAt,
  replaceAt,
} from "./ui";

/** Kópia bloku s novými ID (aby sa nebili s originálom). */
function cloneBlock(block: PageBlock): PageBlock {
  const copy: PageBlock = structuredClone(block);
  return {
    ...copy,
    id: newId(),
    name: `${block.name} (kópia)`,
    anchor: "",
    navLabel: "",
    elements: copy.elements.map((e) => ({ ...e, id: newId() })),
  };
}

function backgroundPreview(bg: string): string {
  if (bg.startsWith("#")) return bg;
  if (bg === "white") return "#ffffff";
  if (bg === "gradient")
    return "linear-gradient(135deg, var(--color-brand-200), var(--color-brand-100), var(--color-brand-50))";
  return `var(--color-${bg})`;
}

/** Krátky popis prvku do zbaleného riadku. */
function elementSummary(e: PageElement): string {
  switch (e.type) {
    case "eyebrow":
    case "heading":
    case "text":
    case "date":
    case "badge":
    case "button":
      return e.text;
    case "list":
      return e.items.join(", ");
    case "countdown":
      return e.target.replace("T", " ");
    case "schedule":
      return e.days.map((d) => d.day).join(", ");
    case "cards":
      return e.items.map((c) => c.title).join(", ");
    case "swatches":
      return e.items.map((s) => s.name).join(", ");
    case "image":
      return e.alt || e.url;
    default:
      return "";
  }
}

/* ---------- editor ---------- */

export default function PageEditor({
  initialPage,
  hasSavedPage,
}: {
  initialPage: PageContent;
  hasSavedPage: boolean;
}) {
  const router = useRouter();
  const [page, setPage] = useState(initialPage);
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(initialPage));
  const [isCustom, setIsCustom] = useState(hasSavedPage);
  const [openId, setOpenId] = useState<string | null>(null);
  const [template, setTemplate] = useState(BLOCK_TEMPLATES[0].id);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const dirty = JSON.stringify(page) !== savedJson;

  // Upozornenie pri odchode s neuloženými zmenami.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Náhľad posunieme na blok, ktorý sa práve otvoril v ľavom paneli.
  const previewRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!openId) return;
    const preview = previewRef.current;
    const section = preview?.querySelector<HTMLElement>(`[data-block-id="${openId}"]`);
    if (preview && section) preview.scrollTo({ top: section.offsetTop - 60, behavior: "smooth" });
  }, [openId]);

  function setBlocks(update: (blocks: PageBlock[]) => PageBlock[]) {
    setPage((p) => ({ ...p, blocks: update(p.blocks) }));
    setMessage(null);
  }

  function updateBlock(id: string, patch: Partial<PageBlock>) {
    setBlocks((blocks) => blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  }

  function addBlock() {
    const t = BLOCK_TEMPLATES.find((x) => x.id === template) ?? BLOCK_TEMPLATES[0];
    const block = t.create();
    setBlocks((blocks) => {
      // Nový blok pod práve otvorený, inak na koniec.
      const at = blocks.findIndex((b) => b.id === openId);
      if (at < 0) return [...blocks, block];
      return [...blocks.slice(0, at + 1), block, ...blocks.slice(at + 1)];
    });
    setOpenId(block.id);
  }

  function duplicateBlock(index: number) {
    const copy = cloneBlock(page.blocks[index]);
    setBlocks((blocks) => [...blocks.slice(0, index + 1), copy, ...blocks.slice(index + 1)]);
    setOpenId(copy.id);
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

  function handleSave() {
    run(() => savePage(page), "Uložené — hlavná stránka je aktualizovaná.", () => {
      setSavedJson(JSON.stringify(page));
      setIsCustom(true);
    });
  }

  function handleReset() {
    run(resetPage, "Hlavná stránka vrátená na pôvodný obsah.", () => {
      const original = defaultPage();
      setConfirmReset(false);
      setIsCustom(false);
      setPage(original);
      setSavedJson(JSON.stringify(original));
      setOpenId(null);
    });
  }

  /** Klik do náhľadu vyberie blok (odkazy v náhľade nikam nevedú). */
  function handlePreviewClick(e: MouseEvent<HTMLDivElement>) {
    e.preventDefault();
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-block-id]");
    if (!el?.dataset.blockId) return;
    setOpenId(el.dataset.blockId);
    document.getElementById(`block-${el.dataset.blockId}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const deleting = page.blocks.find((b) => b.id === deleteId);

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
            href="/"
            target="_blank"
            className="px-4 py-2 rounded-full border border-slate-200 bg-white text-slate-600 text-sm hover:bg-slate-50"
          >
            Zobraziť stránku ↗
          </Link>
          <button
            type="button"
            disabled={isPending || !isCustom}
            onClick={() => setConfirmReset(true)}
            className="px-4 py-2 rounded-full border border-slate-200 bg-white text-slate-600 text-sm hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Obnoviť pôvodnú stránku
          </button>
          <button
            type="button"
            disabled={isPending || !dirty}
            onClick={() => {
              setPage(JSON.parse(savedJson));
              setMessage(null);
            }}
            className="px-4 py-2 rounded-full border border-brand-200 bg-white text-brand-700 text-sm hover:bg-brand-50 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Zahodiť zmeny
          </button>
          <button
            type="button"
            disabled={isPending || !dirty}
            onClick={handleSave}
            className="px-6 py-2 rounded-full bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-md shadow-brand-600/30 disabled:bg-slate-300 disabled:shadow-none disabled:cursor-not-allowed"
          >
            {isPending ? "Ukladám…" : "Uložiť"}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(380px,460px)_1fr] gap-6 items-start">
        {/* Ľavý panel: bloky */}
        <div className="space-y-3">
          <Panel>
            <Label text="Text vľavo v hornom menu">
              <input
                type="text"
                value={page.navTitle}
                maxLength={40}
                onChange={(e) => {
                  setPage({ ...page, navTitle: e.target.value });
                  setMessage(null);
                }}
                className={inputClass}
              />
            </Label>
          </Panel>

          {page.blocks.map((block, i) => (
            <BlockCard
              key={block.id}
              block={block}
              open={openId === block.id}
              isFirst={i === 0}
              isLast={i === page.blocks.length - 1}
              onToggle={() => setOpenId(openId === block.id ? null : block.id)}
              onChange={(patch) => updateBlock(block.id, patch)}
              onMove={(dir) => setBlocks((blocks) => move(blocks, i, dir))}
              onDuplicate={() => duplicateBlock(i)}
              onDelete={() => setDeleteId(block.id)}
            />
          ))}

          <Panel>
            <p className="font-serif text-lg text-brand-900 mb-2">Pridať blok</p>
            <div className="flex gap-2">
              <select value={template} onChange={(e) => setTemplate(e.target.value)} className={inputClass}>
                {BLOCK_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={addBlock}
                className="shrink-0 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium"
              >
                Pridať
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Pridá sa pod práve otvorený blok (alebo na koniec). Poradie zmeníš šípkami.
            </p>
          </Panel>
        </div>

        {/* Pravý panel: živý náhľad (relative → offsetTop blokov je voči nemu) */}
        <div className="lg:sticky lg:top-24">
          <p className="text-xs uppercase tracking-widest text-slate-500 mb-2 px-1">
            Náhľad — kliknutím vyberieš blok
          </p>
          <div
            ref={previewRef}
            onClickCapture={handlePreviewClick}
            className="relative h-[70vh] lg:h-[calc(100vh-9rem)] overflow-auto rounded-3xl border border-brand-100 bg-white shadow-lg shadow-brand-500/10"
          >
            <nav className="sticky top-0 z-30 backdrop-blur-md bg-brand-50/70 border-b border-brand-100 px-5 py-3 flex items-center justify-between gap-3">
              <span className="font-serif text-xl tracking-wide text-brand-900">{page.navTitle}</span>
              <span className="flex flex-wrap justify-end gap-x-5 gap-y-1 text-xs uppercase tracking-widest text-brand-800">
                {page.blocks
                  .filter((b) => !b.hidden && b.navLabel)
                  .map((b) => (
                    <span key={b.id}>{b.navLabel}</span>
                  ))}
                <span>Playlist</span>
              </span>
            </nav>
            <PageBlocks blocks={page.blocks} selectedId={openId} />
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={deleting != null}
        title="Vymazať blok?"
        variant="danger"
        confirmLabel="Vymazať"
        cancelLabel="Zrušiť"
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          setBlocks((blocks) => blocks.filter((b) => b.id !== deleteId));
          setDeleteId(null);
        }}
        message={
          <>
            Blok <strong className="text-slate-800">{deleting?.name || "bez názvu"}</strong> sa odstráni zo
            stránky. Kým neklikneš na Uložiť, vieš to vrátiť cez „Zahodiť zmeny“.
          </>
        }
      />

      <ConfirmDialog
        open={confirmReset}
        title="Obnoviť pôvodnú stránku?"
        variant="danger"
        confirmLabel="Obnoviť"
        cancelLabel="Zrušiť"
        isBusy={isPending}
        onCancel={() => setConfirmReset(false)}
        onConfirm={handleReset}
        message="Všetky tvoje úpravy hlavnej stránky sa zmažú a vráti sa pôvodný obsah. Táto akcia sa nedá vrátiť späť."
      />
    </div>
  );
}

/* ---------- blok ---------- */

function BlockCard({
  block,
  open,
  isFirst,
  isLast,
  onToggle,
  onChange,
  onMove,
  onDuplicate,
  onDelete,
}: {
  block: PageBlock;
  open: boolean;
  isFirst: boolean;
  isLast: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<PageBlock>) => void;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const [elementType, setElementType] = useState<ElementType>("text");
  const setStyle = (patch: Partial<BlockStyle>) => onChange({ style: { ...block.style, ...patch } });
  const setElements = (elements: PageElement[]) => onChange({ elements });

  return (
    <div
      id={`block-${block.id}`}
      className={`scroll-mt-24 rounded-2xl border bg-white/90 backdrop-blur shadow-sm shadow-brand-500/10 ${
        open ? "border-brand-400 ring-2 ring-brand-200" : "border-white"
      }`}
    >
      {/* Hlavička */}
      <div className="flex items-center gap-1 p-2 pl-3">
        <span
          className="w-5 h-5 shrink-0 rounded-md border border-slate-200"
          style={{ background: backgroundPreview(block.style.background) }}
          aria-hidden="true"
        />
        <button type="button" onClick={onToggle} className="flex-1 min-w-0 text-left px-2 py-1">
          <span className={`block truncate font-medium ${block.hidden ? "text-slate-400 line-through" : "text-slate-800"}`}>
            {block.name || "Bez názvu"}
          </span>
          <span className="block text-xs text-slate-400 truncate">
            {block.elements.length} prvkov{block.navLabel ? ` · v menu „${block.navLabel}"` : ""}
          </span>
        </button>
        <button type="button" className={iconButton} disabled={isFirst} onClick={() => onMove(-1)} title="Posunúť vyššie">
          ↑
        </button>
        <button type="button" className={iconButton} disabled={isLast} onClick={() => onMove(1)} title="Posunúť nižšie">
          ↓
        </button>
        <button type="button" className={iconButton} onClick={onDuplicate} title="Duplikovať">
          ⧉
        </button>
        <button
          type="button"
          className={iconButton}
          onClick={() => onChange({ hidden: !block.hidden })}
          title={block.hidden ? "Zobraziť na stránke" : "Skryť zo stránky"}
        >
          {block.hidden ? "◌" : "◉"}
        </button>
        <button
          type="button"
          className={`${iconButton} hover:!bg-rose-50 hover:!text-rose-600`}
          onClick={onDelete}
          title="Vymazať blok"
        >
          ✕
        </button>
      </div>

      {open && (
        <div className="border-t border-brand-100 p-4 space-y-5">
          {/* Základ */}
          <div className="grid grid-cols-2 gap-3">
            <Label text="Názov bloku (iba v editore)" className="col-span-2">
              <input
                type="text"
                value={block.name}
                maxLength={80}
                onChange={(e) => onChange({ name: e.target.value })}
                className={inputClass}
              />
            </Label>
            <Label text="Položka v hornom menu">
              <input
                type="text"
                value={block.navLabel}
                maxLength={40}
                placeholder="(nie je v menu)"
                onChange={(e) => onChange({ navLabel: e.target.value })}
                className={inputClass}
              />
            </Label>
            <Label text="Odkaz na blok (#)">
              <input
                type="text"
                value={block.anchor}
                maxLength={40}
                placeholder={block.id}
                onChange={(e) => onChange({ anchor: e.target.value.replace(/[^a-z0-9-]/gi, "").toLowerCase() })}
                className={inputClass}
              />
            </Label>
            <p className="col-span-2 -mt-1 text-xs text-slate-500">
              Tlačidlo môže viesť na tento blok cez odkaz <code className="text-brand-700">#{blockAnchor(block)}</code>.
            </p>
          </div>

          {/* Vzhľad */}
          <Section title="Vzhľad">
            <Label text="Pozadie">
              <div className="flex flex-wrap items-center gap-1.5">
                {BACKGROUNDS.map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    title={BACKGROUND_LABELS[bg]}
                    aria-label={BACKGROUND_LABELS[bg]}
                    onClick={() => setStyle({ background: bg })}
                    className={`w-8 h-8 rounded-lg border-2 transition-transform hover:scale-110 ${
                      block.style.background === bg ? "border-brand-600 scale-110" : "border-slate-200"
                    }`}
                    style={{ background: backgroundPreview(bg) }}
                  />
                ))}
                <label
                  title="Vlastná farba"
                  className={`relative w-8 h-8 rounded-lg border-2 overflow-hidden cursor-pointer ${
                    block.style.background.startsWith("#") ? "border-brand-600 scale-110" : "border-slate-200"
                  }`}
                  style={{
                    background: block.style.background.startsWith("#")
                      ? block.style.background
                      : "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)",
                  }}
                >
                  <input
                    type="color"
                    value={block.style.background.startsWith("#") ? block.style.background : "#ffffff"}
                    onChange={(e) => setStyle({ background: e.target.value })}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </label>
              </div>
            </Label>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Odsadenie" value={block.style.padding} options={PADDING_LABELS} onChange={(v) => setStyle({ padding: v })} />
              <SelectField label="Šírka obsahu" value={block.style.width} options={WIDTH_LABELS} onChange={(v) => setStyle({ width: v })} />
              <SelectField
                label="Zarovnanie"
                value={block.style.align}
                options={{ center: "Na stred", left: "Vľavo" }}
                onChange={(v) => setStyle({ align: v })}
              />
              <SelectField label="Vlna" value={block.style.wave} options={WAVE_LABELS} onChange={(v) => setStyle({ wave: v })} />
              <SelectField
                label="Animácia"
                value={block.style.animation}
                options={ANIMATION_LABELS}
                onChange={(v) => setStyle({ animation: v })}
              />
              <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={block.style.blobs}
                  onChange={(e) => setStyle({ blobs: e.target.checked })}
                  className="w-4 h-4 accent-brand-500"
                />
                Ozdobné škvrny
              </label>
            </div>
          </Section>

          {/* Obsah */}
          <Section title="Obsah (zhora nadol)">
            {block.elements.length === 0 && <p className="text-sm text-slate-400">Blok je zatiaľ prázdny.</p>}
            <div className="space-y-2">
              {block.elements.map((el, i) => (
                <ElementCard
                  key={el.id}
                  element={el}
                  isFirst={i === 0}
                  isLast={i === block.elements.length - 1}
                  onChange={(next) => setElements(replaceAt(block.elements, i, next))}
                  onMove={(dir) => setElements(move(block.elements, i, dir))}
                  onDelete={() => setElements(removeAt(block.elements, i))}
                />
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <select
                value={elementType}
                onChange={(e) => setElementType(e.target.value as ElementType)}
                className={inputClass}
              >
                {(Object.keys(ELEMENT_LABELS) as ElementType[]).map((t) => (
                  <option key={t} value={t}>
                    {ELEMENT_LABELS[t]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setElements([...block.elements, newElement(elementType)])}
                className="shrink-0 px-4 py-2 rounded-xl border border-brand-300 bg-white text-brand-700 text-sm font-medium hover:bg-brand-50"
              >
                + Pridať prvok
              </button>
            </div>
          </Section>
        </div>
      )}
    </div>
  );
}

/* ---------- prvok ---------- */

function ElementCard({
  element,
  isFirst,
  isLast,
  onChange,
  onMove,
  onDelete,
}: {
  element: PageElement;
  isFirst: boolean;
  isLast: boolean;
  onChange: (next: PageElement) => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const summary = elementSummary(element);

  return (
    <div className={`rounded-xl border ${open ? "border-brand-300 bg-brand-50/40" : "border-slate-100 bg-white"}`}>
      <div className="flex items-center gap-1 p-1.5 pl-3">
        <button type="button" onClick={() => setOpen(!open)} className="flex-1 min-w-0 text-left py-0.5">
          <span className="block text-xs font-semibold uppercase tracking-wider text-brand-600">
            {ELEMENT_LABELS[element.type]}
          </span>
          {summary && <span className="block text-sm text-slate-600 truncate">{summary}</span>}
        </button>
        <button type="button" className={iconButton} disabled={isFirst} onClick={() => onMove(-1)} title="Vyššie">
          ↑
        </button>
        <button type="button" className={iconButton} disabled={isLast} onClick={() => onMove(1)} title="Nižšie">
          ↓
        </button>
        <button
          type="button"
          className={`${iconButton} hover:!bg-rose-50 hover:!text-rose-600`}
          onClick={onDelete}
          title="Odstrániť prvok"
        >
          ✕
        </button>
      </div>
      {open && (
        <div className="border-t border-brand-100 p-3 space-y-3">
          <ElementFields element={element} onChange={onChange} />
        </div>
      )}
    </div>
  );
}

const FORMAT_HINT = "Tip: *text* = zvýraznené (kurzíva vo farbe), **text** = tučné.";

function ElementFields({ element: e, onChange }: { element: PageElement; onChange: (next: PageElement) => void }) {
  switch (e.type) {
    case "eyebrow":
    case "date":
    case "badge":
      return <TextField label="Text" value={e.text} onChange={(text) => onChange({ ...e, text })} />;

    case "heading":
      return (
        <>
          <TextField label="Text" value={e.text} onChange={(text) => onChange({ ...e, text })} hint={FORMAT_HINT} />
          <SelectField label="Veľkosť" value={e.size} options={HEADING_SIZE_LABELS} onChange={(size) => onChange({ ...e, size })} />
        </>
      );

    case "text":
      return (
        <>
          <AreaField label="Text" value={e.text} onChange={(text) => onChange({ ...e, text })} hint={FORMAT_HINT} />
          <SelectField label="Veľkosť" value={e.size} options={TEXT_SIZE_LABELS} onChange={(size) => onChange({ ...e, size })} />
        </>
      );

    case "button":
      return (
        <>
          <TextField label="Text tlačidla" value={e.text} onChange={(text) => onChange({ ...e, text })} />
          <TextField
            label="Odkaz"
            value={e.href}
            onChange={(href) => onChange({ ...e, href })}
            hint="/confirmation = potvrdenie účasti, /music = playlist, #info = blok na stránke, alebo celá adresa https://…"
          />
          <SelectField
            label="Štýl"
            value={e.variant}
            options={{ primary: "Plné (hlavné)", secondary: "Svetlé (vedľajšie)" }}
            onChange={(variant) => onChange({ ...e, variant })}
          />
        </>
      );

    case "list":
      return (
        <AreaField
          label="Položky (každá na novom riadku)"
          value={e.items.join("\n")}
          onChange={(v) => onChange({ ...e, items: v.split("\n") })}
        />
      );

    case "countdown":
      return (
        <Label text="Odpočítavať do">
          <input
            type="datetime-local"
            value={e.target.slice(0, 16)}
            onChange={(ev) => onChange({ ...e, target: ev.target.value })}
            className={inputClass}
          />
        </Label>
      );

    case "schedule":
      return <ScheduleFields days={e.days} onChange={(days) => onChange({ ...e, days })} />;

    case "cards":
      return (
        <>
          <SelectField
            label="Stĺpce"
            value={String(e.columns) as "1" | "2" | "3"}
            options={{ "1": "1", "2": "2", "3": "3" }}
            onChange={(v) => onChange({ ...e, columns: Number(v) as 1 | 2 | 3 })}
          />
          <CardsFields items={e.items} onChange={(items) => onChange({ ...e, items })} />
        </>
      );

    case "swatches":
      return <SwatchFields items={e.items} onChange={(items) => onChange({ ...e, items })} />;

    case "image":
      return (
        <>
          <TextField
            label="Adresa obrázka (https://…)"
            value={e.url}
            onChange={(url) => onChange({ ...e, url })}
            hint="Obrázok musí byť niekde na internete (napr. Google Fotky → kopírovať adresu obrázka)."
          />
          <TextField label="Popis (pre čítačky obrazovky)" value={e.alt} onChange={(alt) => onChange({ ...e, alt })} />
        </>
      );

    case "spacer":
      return (
        <SelectField
          label="Veľkosť"
          value={e.size}
          options={{ sm: "Malá", md: "Stredná", lg: "Veľká" }}
          onChange={(size) => onChange({ ...e, size })}
        />
      );

    case "ornament":
      return <p className="text-sm text-slate-500">Ozdobná čiarka nemá nastavenia.</p>;
  }
}

function ScheduleFields({ days, onChange }: { days: ScheduleDay[]; onChange: (days: ScheduleDay[]) => void }) {
  return (
    <div className="space-y-3">
      {days.map((day, d) => {
        const setDay = (patch: Partial<ScheduleDay>) => onChange(replaceAt(days, d, { ...day, ...patch }));
        return (
          <div key={d} className="p-3 rounded-xl border border-slate-200 bg-white space-y-2">
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={day.day}
                onChange={(e) => setDay({ day: e.target.value })}
                placeholder="Deň, napr. 27. 8."
                className={`${inputClass} font-semibold`}
              />
              <RowButtons
                isFirst={d === 0}
                isLast={d === days.length - 1}
                onMove={(dir) => onChange(move(days, d, dir))}
                onDelete={() => onChange(removeAt(days, d))}
              />
            </div>
            {day.items.map((item, i) => (
              <div key={i} className="flex items-start gap-1 pl-2 border-l-2 border-brand-200">
                <div className="flex-1 grid grid-cols-[5.5rem_1fr] gap-1">
                  <input
                    type="text"
                    value={item.time}
                    placeholder="Čas"
                    onChange={(e) => setDay({ items: replaceAt(day.items, i, { ...item, time: e.target.value }) })}
                    className={inputClass}
                  />
                  <input
                    type="text"
                    value={item.title}
                    placeholder="Čo sa deje"
                    onChange={(e) => setDay({ items: replaceAt(day.items, i, { ...item, title: e.target.value }) })}
                    className={inputClass}
                  />
                  <input
                    type="text"
                    value={item.desc}
                    placeholder="Popis (nepovinné)"
                    onChange={(e) => setDay({ items: replaceAt(day.items, i, { ...item, desc: e.target.value }) })}
                    className={`${inputClass} col-span-2`}
                  />
                </div>
                <RowButtons
                  isFirst={i === 0}
                  isLast={i === day.items.length - 1}
                  onMove={(dir) => setDay({ items: move(day.items, i, dir) })}
                  onDelete={() => setDay({ items: removeAt(day.items, i) })}
                />
              </div>
            ))}
            <button
              type="button"
              className={addButton}
              onClick={() => setDay({ items: [...day.items, { time: "", title: "", desc: "" }] })}
            >
              + Bod programu
            </button>
          </div>
        );
      })}
      <button type="button" className={addButton} onClick={() => onChange([...days, { day: "", items: [] }])}>
        + Deň
      </button>
    </div>
  );
}

function CardsFields({ items, onChange }: { items: CardItem[]; onChange: (items: CardItem[]) => void }) {
  return (
    <div className="space-y-3">
      {items.map((card, i) => {
        const set = (patch: Partial<CardItem>) => onChange(replaceAt(items, i, { ...card, ...patch }));
        return (
          <div key={i} className="p-3 rounded-xl border border-slate-200 bg-white space-y-2">
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={card.title}
                placeholder="Nadpis karty"
                onChange={(e) => set({ title: e.target.value })}
                className={`${inputClass} font-semibold`}
              />
              <RowButtons
                isFirst={i === 0}
                isLast={i === items.length - 1}
                onMove={(dir) => onChange(move(items, i, dir))}
                onDelete={() => onChange(removeAt(items, i))}
              />
            </div>
            <textarea
              value={card.text}
              rows={3}
              placeholder="Text karty"
              onChange={(e) => set({ text: e.target.value })}
              className={`${inputClass} resize-y`}
            />
            <input
              type="text"
              value={card.note}
              placeholder="Poznámka kurzívou (nepovinné)"
              onChange={(e) => set({ note: e.target.value })}
              className={inputClass}
            />
            <SelectField label="Vzhľad karty" value={card.variant} options={CARD_VARIANT_LABELS} onChange={(variant) => set({ variant })} />
          </div>
        );
      })}
      <button
        type="button"
        className={addButton}
        onClick={() => onChange([...items, { title: "", text: "", note: "", variant: items.at(-1)?.variant ?? "accent" }])}
      >
        + Karta
      </button>
    </div>
  );
}

const SWATCH_TOKENS = ["brand-100", "brand-200", "brand-300", "brand-400", "brand-500", "brand-700"];

function SwatchFields({ items, onChange }: { items: Swatch[]; onChange: (items: Swatch[]) => void }) {
  return (
    <div className="space-y-2">
      {items.map((sw, i) => {
        const set = (patch: Partial<Swatch>) => onChange(replaceAt(items, i, { ...sw, ...patch }));
        const isHex = sw.color.startsWith("#");
        return (
          <div key={i} className="flex items-center gap-1.5">
            <label
              className="relative w-9 h-9 shrink-0 rounded-full border-2 border-white shadow ring-1 ring-slate-200 overflow-hidden cursor-pointer"
              style={{ background: isHex ? sw.color : `var(--color-${sw.color})` }}
              title="Vlastná farba"
            >
              <input
                type="color"
                value={isHex ? sw.color : "#cccccc"}
                onChange={(e) => set({ color: e.target.value })}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
            </label>
            <select
              value={isHex ? "custom" : sw.color}
              onChange={(e) => e.target.value !== "custom" && set({ color: e.target.value })}
              className={`${inputClass} !w-28`}
            >
              {SWATCH_TOKENS.map((t) => (
                <option key={t} value={t}>
                  Téma {t.replace("brand-", "")}
                </option>
              ))}
              <option value="custom">Vlastná</option>
            </select>
            <input
              type="text"
              value={sw.name}
              placeholder="Názov"
              onChange={(e) => set({ name: e.target.value })}
              className={inputClass}
            />
            <RowButtons
              isFirst={i === 0}
              isLast={i === items.length - 1}
              onMove={(dir) => onChange(move(items, i, dir))}
              onDelete={() => onChange(removeAt(items, i))}
            />
          </div>
        );
      })}
      <button type="button" className={addButton} onClick={() => onChange([...items, { color: "brand-200", name: "" }])}>
        + Farba
      </button>
      <p className="text-xs text-slate-500">„Téma“ farby sa menia spolu s dizajnom stránky, vlastné ostanú.</p>
    </div>
  );
}
