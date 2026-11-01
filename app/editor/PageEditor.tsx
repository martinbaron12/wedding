"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useRef, useState, useTransition, type MouseEvent } from "react";
import { useRouter } from "next/navigation";

import { resetPage, savePage } from "@/app/actions/main-page";
import ColorInput from "@/app/components/ColorInput";
import PageBlocks from "@/app/components/PageBlocks";
import ConfirmDialog from "@/app/guests/ConfirmDialog";
import {
  ANIMATION_LABELS,
  BACKGROUND_LABELS,
  BLOCK_TEMPLATES,
  CARD_VARIANT_LABELS,
  ELEMENT_LABELS,
  HEADING_SIZE_LABELS,
  IMAGE_FRAME_STYLE,
  MAX_ZOOM,
  MIN_ZOOM,
  PADDING_LABELS,
  PHOTO_FRAME_LABELS,
  PHOTOS_ASPECT_LABELS,
  PHOTOS_FILTER_LABELS,
  PHOTOS_FRAME_LABELS,
  PHOTOS_LAYOUT_LABELS,
  PHOTO_LAYOUT_LABELS,
  TEXT_COLOR_LABELS,
  TEXT_SIZE_LABELS,
  TEXT_WEIGHTS,
  TEXT_WEIGHT_LABELS,
  VEIL_LABELS,
  WAVE_LABELS,
  WIDTH_LABELS,
  blockAnchor,
  cssColor,
  defaultPage,
  imageBox,
  photoAspect,
  imageStyle,
  newElement,
  newId,
  type BlockStyle,
  type CardItem,
  type ElementType,
  type PageBlock,
  type PageContent,
  type PageElement,
  type PageImage,
  type PhotosLook,
  type TextLook,
  type TextWeight,
  type ScheduleDay,
  type Swatch,
} from "@/app/lib/page-blocks";
import { uploadFiles, uploadMany } from "@/app/fotky/upload-photo";
import { FONTS, type FontId } from "@/app/lib/theme";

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
  if (bg === "gradient")
    return "linear-gradient(135deg, var(--color-brand-200), var(--color-brand-100), var(--color-brand-50))";
  return cssColor(bg);
}

/** Štvorčeky farieb z palety + vlastná farba (`#rrggbb`). */
function ColorChoices<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Record<T, string>;
  value: string;
  onChange: (v: string) => void;
}) {
  const custom = value.startsWith("#");
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {(Object.keys(options) as T[]).map((c) => (
        <button
          key={c}
          type="button"
          title={options[c]}
          aria-label={options[c]}
          onClick={() => onChange(c)}
          className={`w-8 h-8 rounded-lg border-2 transition-transform hover:scale-110 ${
            value === c ? "border-brand-600 scale-110" : "border-slate-200"
          }`}
          style={{ background: backgroundPreview(c) }}
        />
      ))}
      <label
        title="Vlastná farba"
        className={`relative w-8 h-8 rounded-lg border-2 overflow-hidden cursor-pointer ${
          custom ? "border-brand-600 scale-110" : "border-slate-200"
        }`}
        style={{ background: custom ? value : "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)" }}
      >
        <input
          type="color"
          value={custom ? value : "#ffffff"}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 opacity-0 cursor-pointer"
        />
      </label>
    </div>
  );
}

/** Posuvník s hodnotou v popise. */
function RangeField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <Label text={label}>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-brand-500"
      />
    </Label>
  );
}

/** Rozloženie a vzhľad prvku „Fotky". */
function PhotosLookFields({ look, onChange }: { look: PhotosLook; onChange: (patch: Partial<PhotosLook>) => void }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Rozloženie" value={look.layout} options={PHOTOS_LAYOUT_LABELS} onChange={(layout) => onChange({ layout })} />
        <SelectField label="Tvar" value={look.frame} options={PHOTOS_FRAME_LABELS} onChange={(frame) => onChange({ frame })} />
        {look.layout !== "masonry" && look.frame !== "circle" && (
          <SelectField label="Pomer strán" value={look.aspect} options={PHOTOS_ASPECT_LABELS} onChange={(aspect) => onChange({ aspect })} />
        )}
        <SelectField label="Vzhľad" value={look.filter} options={PHOTOS_FILTER_LABELS} onChange={(filter) => onChange({ filter })} />
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2">
        <RangeField
          label={look.layout === "carousel" ? `Naraz vidno ${look.columns}` : `Stĺpce ${look.columns}`}
          value={look.columns}
          min={1}
          max={6}
          onChange={(columns) => onChange({ columns })}
        />
        <RangeField
          label={look.layout === "collage" ? `Prekrytie ${look.gap} px` : `Medzera ${look.gap} px`}
          value={look.gap}
          min={0}
          max={64}
          onChange={(gap) => onChange({ gap })}
        />
        {look.frame !== "circle" && look.frame !== "polaroid" && (
          <RangeField label={`Zaoblenie ${look.radius} px`} value={look.radius} min={0} max={64} onChange={(radius) => onChange({ radius })} />
        )}
        <RangeField
          label={look.height === 0 ? "Výška fotiek: podľa pomeru strán" : `Výška fotiek ${look.height} px`}
          value={look.height}
          min={0}
          max={900}
          onChange={(height) => onChange({ height: height < 100 ? 0 : height })}
        />
        <RangeField label={`Prechod do pozadia ${look.fade} %`} value={look.fade} min={0} max={45} onChange={(fade) => onChange({ fade })} />
        <RangeField label={`Okraj ${look.border} px`} value={look.border} min={0} max={16} onChange={(border) => onChange({ border })} />
        <label className="flex items-center gap-2 self-end pb-1 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={look.shadow}
            onChange={(e) => onChange({ shadow: e.target.checked })}
            className="w-4 h-4 accent-brand-500"
          />
          Tieň
        </label>
      </div>
      <div className="grid grid-cols-3 gap-x-3">
        <RangeField label={`Jas ${look.brightness} %`} value={look.brightness} min={50} max={150} onChange={(brightness) => onChange({ brightness })} />
        <RangeField label={`Kontrast ${look.contrast} %`} value={look.contrast} min={50} max={150} onChange={(contrast) => onChange({ contrast })} />
        <RangeField label={`Sýtosť ${look.saturation} %`} value={look.saturation} min={0} max={200} onChange={(saturation) => onChange({ saturation })} />
      </div>
      {(look.brightness !== 100 || look.contrast !== 100 || look.saturation !== 100) && (
        <button
          type="button"
          className="px-2 py-1 rounded-lg text-xs text-slate-500 hover:bg-brand-50 hover:text-brand-700"
          onClick={() => onChange({ brightness: 100, contrast: 100, saturation: 100 })}
        >
          Vrátiť jas, kontrast a sýtosť
        </button>
      )}
      {look.border > 0 && (
        <Label text="Farba okraja">
          <ColorChoices options={VEIL_LABELS} value={look.borderColor} onChange={(borderColor) => onChange({ borderColor })} />
        </Label>
      )}
      <p className="text-xs text-slate-400">
        Na mobile sú najviac 2 stĺpce, pás ukazuje jednu fotku a kúsok ďalšej a pevná výška je 60 %. Mozaika má vždy
        pôvodné tvary.
      </p>
    </div>
  );
}

/** Písmo, hrúbka, kurzíva, farba a veľkosť textu. Prázdne = podľa štýlu prvku. */
function TextLookFields({ look, onChange }: { look: TextLook; onChange: (patch: Partial<TextLook>) => void }) {
  const toggle = "w-9 h-9 rounded-lg border text-sm transition-colors";
  const on = "border-brand-500 bg-brand-50 text-brand-800";
  const off = "border-slate-200 bg-white text-slate-600 hover:bg-brand-50";
  return (
    <div className="space-y-3 rounded-xl border border-brand-100 bg-white/60 p-3">
      <div className="flex items-end gap-2">
        <Label text="Písmo" className="flex-1 min-w-0">
          <select
            value={look.font ?? ""}
            onChange={(e) => onChange({ font: (e.target.value || undefined) as FontId | undefined })}
            className={inputClass}
          >
            <option value="">Podľa dizajnu stránky</option>
            {FONTS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </Label>
        <button
          type="button"
          title="Tučné"
          onClick={() => onChange({ weight: look.weight !== undefined && look.weight >= 700 ? undefined : 700 })}
          className={`${toggle} font-bold ${look.weight !== undefined && look.weight >= 700 ? on : off}`}
        >
          B
        </button>
        <button
          type="button"
          title="Kurzíva"
          onClick={() => onChange({ italic: look.italic ? undefined : true })}
          className={`${toggle} italic font-serif ${look.italic ? on : off}`}
        >
          I
        </button>
      </div>
      <Label text="Hrúbka">
        <select
          value={look.weight ?? ""}
          onChange={(e) => onChange({ weight: e.target.value ? (Number(e.target.value) as TextWeight) : undefined })}
          className={inputClass}
        >
          <option value="">Podľa štýlu prvku</option>
          {TEXT_WEIGHTS.map((w) => (
            <option key={w} value={w}>
              {TEXT_WEIGHT_LABELS[w]} ({w})
            </option>
          ))}
        </select>
      </Label>
      <Label text="Farba">
        <div className="flex flex-wrap items-center gap-2">
          <ColorChoices options={TEXT_COLOR_LABELS} value={look.color ?? ""} onChange={(color) => onChange({ color })} />
          {look.color && (
            <button
              type="button"
              onClick={() => onChange({ color: undefined })}
              className="px-2 py-1 rounded-lg text-xs text-slate-500 hover:bg-brand-50 hover:text-brand-700"
            >
              Predvolená
            </button>
          )}
        </div>
      </Label>
      <ScaleField value={look.scale} onChange={(scale) => onChange({ scale })} />
    </div>
  );
}

/** Posuvník veľkosti textu v % (100 = predvolená). */
function ScaleField({ value = 100, onChange }: { value?: number; onChange: (v: number) => void }) {
  return (
    <Label text={`Veľkosť textu ${value} %`}>
      <div className="flex items-center gap-2">
        <input
          type="range"
          min={50}
          max={250}
          step={5}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full accent-brand-500"
        />
        {value !== 100 && (
          <button
            type="button"
            onClick={() => onChange(100)}
            className="shrink-0 px-2 py-1 rounded-lg text-xs text-slate-500 hover:bg-brand-50 hover:text-brand-700"
          >
            100 %
          </button>
        )}
      </div>
    </Label>
  );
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
    case "photos":
      return e.images.length === 1 ? "1 fotka" : `${e.images.length} fotky`;
    default:
      return "";
  }
}

/** ID svadby — kam sa nahrávajú fotky stránky. */
const WeddingContext = createContext(0);

/* ---------- editor ---------- */

export default function PageEditor({
  initialPage,
  hasSavedPage,
  weddingId,
}: {
  initialPage: PageContent;
  hasSavedPage: boolean;
  weddingId: number;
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
    <WeddingContext.Provider value={weddingId}>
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
    </WeddingContext.Provider>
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
              <ColorChoices
                options={BACKGROUND_LABELS}
                value={block.style.background}
                onChange={(background) => setStyle({ background })}
              />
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

          {/* Fotka */}
          <Section title="Fotka bloku">
            {block.style.photos.length > 0 && (
              <div className="grid grid-cols-2 gap-3">
                <SelectField
                  label="Umiestnenie"
                  value={block.style.photoLayout}
                  options={PHOTO_LAYOUT_LABELS}
                  onChange={(v) => setStyle({ photoLayout: v })}
                />
                {block.style.photoLayout !== "background" && (
                  <SelectField
                    label="Tvar"
                    value={block.style.photoFrame}
                    options={PHOTO_FRAME_LABELS}
                    onChange={(v) => setStyle({ photoFrame: v })}
                  />
                )}
              </div>
            )}
            {block.style.photos.length > 0 && block.style.photoLayout === "background" && (
              <>
                <Label text="Farba závoja">
                  <ColorChoices
                    options={VEIL_LABELS}
                    value={block.style.photoVeil}
                    onChange={(photoVeil) => setStyle({ photoVeil })}
                  />
                </Label>
                <Label text={`Sila závoja ${block.style.photoVeilOpacity} %`}>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={block.style.photoVeilOpacity}
                    onChange={(e) => setStyle({ photoVeilOpacity: Number(e.target.value) })}
                    className="w-full accent-brand-500"
                  />
                  <span className="block text-xs text-slate-400 mt-1">
                    0 % = čisté fotky. Pri tmavom závoji od 40 % sa text prepne na svetlý.
                  </span>
                </Label>
                {block.style.photos.length > 1 && (
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={block.style.photoBlend}
                      onChange={(e) => setStyle({ photoBlend: e.target.checked })}
                      className="w-4 h-4 accent-brand-500"
                    />
                    Prelínať fotky na styku (inak ostrý okraj)
                  </label>
                )}
              </>
            )}
            <ImagesField
              images={block.style.photos}
              onChange={(photos) => setStyle({ photos })}
              aspect={blockPhotoAspect(block.style)}
              hint="Vedľa obsahu sa ukáže prvá fotka, na pozadí najviac 4 vedľa seba (na mobile iba prvá)."
            />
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
      return (
        <>
          <TextField label="Text" value={e.text} onChange={(text) => onChange({ ...e, text })} />
          <TextLookFields look={e} onChange={(patch) => onChange({ ...e, ...patch })} />
        </>
      );

    case "date":
    case "badge":
      return <TextField label="Text" value={e.text} onChange={(text) => onChange({ ...e, text })} />;

    case "heading":
      return (
        <>
          <TextField label="Text" value={e.text} onChange={(text) => onChange({ ...e, text })} hint={FORMAT_HINT} />
          <SelectField label="Štýl nadpisu" value={e.size} options={HEADING_SIZE_LABELS} onChange={(size) => onChange({ ...e, size })} />
          <TextLookFields look={e} onChange={(patch) => onChange({ ...e, ...patch })} />
        </>
      );

    case "text":
      return (
        <>
          <AreaField label="Text" value={e.text} onChange={(text) => onChange({ ...e, text })} hint={FORMAT_HINT} />
          <SelectField label="Veľkosť" value={e.size} options={TEXT_SIZE_LABELS} onChange={(size) => onChange({ ...e, size })} />
          <TextLookFields look={e} onChange={(patch) => onChange({ ...e, ...patch })} />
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

    case "photos":
      return (
        <>
          <PhotosLookFields look={e} onChange={(patch) => onChange({ ...e, ...patch })} />
          <ImagesField
            images={e.images}
            onChange={(images) => onChange({ ...e, images })}
            aspect={(img) => photoAspect(e, img)}
          />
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

/**
 * Približný pomer strán rámu fotky bloku na počítači — aby výrez v editore
 * zodpovedal stránke. Presný výsledok ukazuje náhľad vpravo.
 */
function blockPhotoAspect(style: BlockStyle): number {
  if (style.photoLayout !== "background") {
    const first = style.photos[0];
    if (style.photoFrame === "plain" && first?.width && first.height) return first.width / first.height;
    return style.photoFrame === "arch" ? 3 / 4 : 4 / 5;
  }
  const columns = Math.min(Math.max(style.photos.length, 1), 4);
  const height = style.padding === "xl" ? 900 : style.padding === "lg" ? 600 : 450;
  return 1400 / columns / height;
}

/** Fotky nahrané priamo v editore (mimo galérie) + výrez každej z nich. */
function ImagesField({
  images,
  onChange,
  aspect,
  hint,
}: {
  images: PageImage[];
  onChange: (images: PageImage[]) => void;
  /** Pomer strán rámu — rovnaký pre všetky fotky alebo podľa fotky. */
  aspect: number | ((img: PageImage) => number);
  hint?: string;
}) {
  const weddingId = useContext(WeddingContext);
  const fileRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFiles(files: File[]) {
    if (files.length === 0) return;
    setError(null);
    setProgress(`Nahrávam 0 / ${files.length}…`);
    const uploaded: PageImage[] = [];
    const { failed, lastError } = await uploadMany(
      files,
      (file) => uploadFiles(file, weddingId, { kind: "page" }),
      (done) => setProgress(`Nahrávam ${done} / ${files.length}…`),
      (f) => uploaded.push({ url: f.url, thumbUrl: f.thumbUrl, width: f.width, height: f.height, x: 50, y: 50, zoom: 1 }),
    );
    setProgress(null);
    if (failed > 0) setError(`${failed} ${failed === 1 ? "fotka sa nenahrala" : "fotky sa nenahrali"}: ${lastError}`);
    if (uploaded.length > 0) onChange([...images, ...uploaded]);
  }

  return (
    <div className="space-y-3">
      {images.map((img, i) => (
        <div key={img.url} className="flex gap-3 items-start">
          <ImageAdjuster
            image={img}
            aspect={typeof aspect === "number" ? aspect : aspect(img)}
            onChange={(next) => onChange(replaceAt(images, i, next))} />
          <div className="flex-1 min-w-0 space-y-2">
            <Label text={`Priblíženie ${img.zoom.toFixed(2)}× (menej ako 1 = oddialené)`}>
              <input
                type="range"
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={0.05}
                value={img.zoom}
                onChange={(e) => onChange(replaceAt(images, i, { ...img, zoom: Number(e.target.value) }))}
                className="w-full accent-brand-500"
              />
            </Label>
            <div className="flex flex-wrap items-center gap-1">
              <RowButtons
                isFirst={i === 0}
                isLast={i === images.length - 1}
                onMove={(dir) => onChange(move(images, i, dir))}
                onDelete={() => onChange(removeAt(images, i))}
              />
              <button
                type="button"
                className="px-2 py-1 rounded-lg text-xs text-slate-500 hover:bg-brand-50 hover:text-brand-700"
                onClick={() => onChange(replaceAt(images, i, { ...img, x: 50, y: 50, zoom: 1 }))}
              >
                Pôvodný výrez
              </button>
            </div>
          </div>
        </div>
      ))}

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          void handleFiles(files);
        }}
      />
      <button type="button" className={addButton} disabled={progress !== null} onClick={() => fileRef.current?.click()}>
        {progress ?? "+ Nahrať fotky"}
      </button>
      {error && <p className="text-xs text-rose-600">{error}</p>}
      {images.length > 0 && (
        <p className="text-xs text-slate-400">
          Ťahaním fotku posuniete, kolieskom myši alebo posuvníkom priblížite. Výsledok vidíte v náhľade vpravo.
          {hint ? ` ${hint}` : ""}
        </p>
      )}
    </div>
  );
}

/** Náhľad výrezu: ťahanie = posun, koliesko = priblíženie. */
function ImageAdjuster({
  image,
  aspect,
  onChange,
}: {
  image: PageImage;
  aspect: number;
  onChange: (next: PageImage) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  // Koliesko potrebuje listener s `passive: false` (aby neskrolovala stránka),
  // ten si drží aktuálnu fotku cez ref.
  const latest = useRef({ image, onChange });
  useEffect(() => {
    latest.current = { image, onChange };
  });
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { image: img, onChange: change } = latest.current;
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, img.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08)));
      change({ ...img, zoom: Math.round(zoom * 100) / 100 });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const clamp = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;

  return (
    <div
      ref={frameRef}
      className="w-28 shrink-0 rounded-lg bg-slate-100 cursor-grab active:cursor-grabbing touch-none select-none ring-1 ring-brand-100"
      style={{ ...IMAGE_FRAME_STYLE, aspectRatio: aspect }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { px: e.clientX, py: e.clientY, x: image.x, y: image.y };
      }}
      onPointerMove={(e) => {
        const start = drag.current;
        const frame = frameRef.current;
        if (!start || !frame) return;
        const rect = frame.getBoundingClientRect();
        // Fotka sa hýbe s myšou: posun o `d` px zmení polohu o d / (rám − fotka).
        // Väčšia fotka ako rám → záporný rozdiel → ťahanie doprava ukáže jej ľavú časť.
        const box = imageBox(image, rect.width, rect.height);
        const axis = (from: number, d: number, free: number) => (Math.abs(free) < 1 ? from : clamp(from + (d / free) * 100));
        onChange({
          ...image,
          x: axis(start.x, e.clientX - start.px, rect.width - box.width),
          y: axis(start.y, e.clientY - start.py, rect.height - box.height),
        });
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- súbory z Blobu sú už zmenšené */}
      <img
        src={image.thumbUrl}
        alt=""
        draggable={false}
        style={imageStyle(image)}
        className="pointer-events-none"
      />
    </div>
  );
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

function SwatchFields({ items, onChange }: { items: Swatch[]; onChange: (items: Swatch[]) => void }) {
  return (
    <div className="space-y-2">
      {items.map((sw, i) => {
        const set = (patch: Partial<Swatch>) => onChange(replaceAt(items, i, { ...sw, ...patch }));
        // Staršie uložené palety môžu mať farbu témy (`brand-…`) — zobrazí
        // sa, kým ju admin neprepíše vlastnou.
        const isHex = sw.color.startsWith("#");
        return (
          <div key={i} className="flex items-start gap-1.5">
            <label
              className="relative w-9 h-9 shrink-0 rounded-full border-2 border-white shadow ring-1 ring-slate-200 overflow-hidden cursor-pointer"
              style={{ background: isHex ? sw.color : `var(--color-${sw.color})` }}
              title="Vybrať farbu"
            >
              <input
                type="color"
                value={isHex ? sw.color : "#cccccc"}
                onChange={(e) => set({ color: e.target.value })}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
            </label>
            <ColorInput
              value={isHex ? sw.color : ""}
              onChange={(color) => set({ color })}
              className={`${inputClass} !w-40`}
            />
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
      <button type="button" className={addButton} onClick={() => onChange([...items, { color: "#b3d1ee", name: "" }])}>
        + Farba
      </button>
      <p className="text-xs text-slate-500">
        Klikni na koliesko alebo zadaj farbu ako HEX (#5e88ba) či RGB (94, 136, 186). Dizajn stránky ich nemení.
      </p>
    </div>
  );
}
