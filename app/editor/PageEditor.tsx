"use client";

import Picker from "@/app/components/Picker";
import Link from "next/link";
import { createContext, useContext, useEffect, useRef, useState, useTransition, type MouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { prepareImport, resetPage, savePage } from "@/app/actions/main-page";
import ColorInput from "@/app/components/ColorInput";
import GiftIcon, { GiftPictogram } from "@/app/components/GiftIcon";
import PageBlocks from "@/app/components/PageBlocks";
import ConfirmDialog from "@/app/guests/ConfirmDialog";
import {
  ANIMATION_LABELS,
  BACKGROUND_LABELS,
  BLOCK_TEMPLATES,
  CARD_VARIANT_LABELS,
  ELEMENT_LABELS,
  GIFT_ICONS,
  GIFT_ICON_LABELS,
  GIFT_PRESETS,
  HEADING_SIZE_LABELS,
  IMAGE_FRAME_STYLE,
  MAX_ZOOM,
  MIN_ZOOM,
  PADDING_LABELS,
  MOBILE_PADDING_LABELS,
  VISIBILITY_LABELS,
  PHOTO_FRAME_LABELS,
  PHOTOS_ASPECT_LABELS,
  PHOTOS_FILTER_LABELS,
  PHOTOS_FRAME_LABELS,
  PHOTOS_LAYOUT_LABELS,
  PHOTO_LAYOUT_LABELS,
  MIN_PHOTO_SIZE,
  MAX_PHOTO_SIZE,
  MAX_PHOTO_OFFSET,
  MAX_PHOTO_ROTATE,
  TEXT_COLOR_LABELS,
  SWATCH_VARIANT_LABELS,
  TEXT_SIZE_LABELS,
  TEXT_WEIGHTS,
  TEXT_WEIGHT_LABELS,
  VEIL_LABELS,
  WAVE_LABELS,
  WIDTH_LABELS,
  blockAnchor,
  cssColor,
  sanitizePage,
  defaultTextColor,
  isDarkBlock,
  defaultPage,
  imageBox,
  photoAspect,
  imageStyle,
  newElement,
  newId,
  type BlockStyle,
  type CardItem,
  type GiftItem,
  type ElementType,
  type PageBlock,
  type PageContent,
  type PageElement,
  type BlockPhoto,
  type BlockPhotoLayout,
  type PageImage,
  type PhotosLook,
  type TextLook,
  type ScheduleDay,
  type Swatch,
} from "@/app/lib/page-blocks";
import { uploadFiles, uploadIcon, uploadMany } from "@/app/fotky/upload-photo";
import { slugify } from "@/app/lib/slug";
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

/** Odkaz (#) z `base`, ktorý ešte nemá iný blok — inak s číslom (dary-2…). */
function uniqueAnchor(base: string, blocks: PageBlock[]): string {
  const taken = new Set(blocks.map(blockAnchor));
  const root = base || "blok";
  let anchor = root;
  for (let n = 2; taken.has(anchor); n++) anchor = `${root}-${n}`;
  return anchor;
}

/** Blok do horného menu: položka = názov bloku, odkaz = unikátny slug. */
function inNav(block: PageBlock, blocks: PageBlock[]): PageBlock {
  const navLabel = block.navLabel || block.name.slice(0, 40);
  const anchor = uniqueAnchor(block.anchor || slugify(navLabel), blocks);
  return { ...block, navLabel, anchor };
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
  fallback,
}: {
  options: Record<T, string>;
  value: string;
  onChange: (v: string) => void;
  /** Farba, ktorá platí, keď nie je zvolená žiadna (prerušovaný rámik). */
  fallback?: string;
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
            value === c
              ? "border-brand-600 scale-110"
              : !value && fallback === c
                ? "border-brand-600 border-dashed"
                : "border-slate-200"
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
        <SelectField
          label={look.layout === "carousel" ? "Naraz vidno na mobile" : "Stĺpce na mobile"}
          value={String(look.mobileColumns) as "0" | "1" | "2" | "3"}
          options={{
            "0": look.layout === "carousel" ? "Automaticky (1 a kúsok ďalšej)" : "Automaticky (najviac 2)",
            "1": "1",
            "2": "2",
            "3": "3",
          }}
          onChange={(v) => onChange({ mobileColumns: Number(v) })}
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
        <label className="col-span-2 flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={look.bleed}
            onChange={(e) => onChange({ bleed: e.target.checked })}
            className="w-4 h-4 accent-brand-500"
          />
          Cez celú šírku bloku (bez odsadenia zo strán)
        </label>
      </div>
      <Label text="Farba závoja">
        <ColorChoices options={VEIL_LABELS} value={look.veil} onChange={(veil) => onChange({ veil })} />
      </Label>
      <RangeField
        label={`Sila závoja ${look.veilOpacity} %${look.veilOpacity === 0 ? " (bez závoja)" : ""}`}
        value={look.veilOpacity}
        min={0}
        max={100}
        onChange={(veilOpacity) => onChange({ veilOpacity })}
      />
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
        Na mobile je pevná výška 60 %. Mozaika má vždy pôvodné tvary. Ktoré fotky sa ukážu na mobile, zvolíš pri
        každej fotke nižšie.
      </p>
    </div>
  );
}

/** Písmo, hrúbka, kurzíva, farba a veľkosť textu. Prázdne = podľa štýlu prvku. */
function TextLookFields({
  look,
  onChange,
  fallbackColor,
}: {
  look: TextLook;
  onChange: (patch: Partial<TextLook>) => void;
  /** Farba prvku bez vlastného nastavenia (podľa štýlu a pozadia bloku). */
  fallbackColor: ReturnType<typeof defaultTextColor>;
}) {
  const [copied, setCopied] = useContext(ColorClipboard);
  // Čo sa skopíruje: vlastná farba, inak predvolená (token z palety, alebo jej hex).
  const current = look.color ?? fallbackColor.token ?? (fallbackColor.css.startsWith("#") ? fallbackColor.css : "white");
  const toggle = "w-9 h-9 rounded-lg border text-sm transition-colors";
  const on = "border-brand-500 bg-brand-50 text-brand-800";
  const off = "border-slate-200 bg-white text-slate-600 hover:bg-brand-50";
  return (
    <div className="space-y-3 rounded-xl border border-brand-100 bg-white/60 p-3">
      <div className="flex items-end gap-2">
        <Label text="Písmo" className="flex-1 min-w-0">
          <Picker
            value={look.font ?? null}
            onChange={(v) => onChange({ font: v ?? undefined })}
            options={FONTS.map((f) => ({ value: f.id as FontId, label: f.label, style: { fontFamily: `var(${f.cssVar})` } }))}
            emptyLabel="Podľa dizajnu stránky"
            ariaLabel="Písmo"
            className={`${inputClass} w-full`}
          />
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
        <Picker
          value={look.weight ?? null}
          onChange={(v) => onChange({ weight: v ?? undefined })}
          options={TEXT_WEIGHTS.map((w) => ({ value: w, label: `${TEXT_WEIGHT_LABELS[w]} (${w})`, style: { fontWeight: w } }))}
          emptyLabel="Podľa štýlu prvku"
          ariaLabel="Hrúbka"
          className={`${inputClass} w-full`}
        />
      </Label>
      <Label text="Farba">
        <span className="flex items-center gap-2 mb-2 text-xs text-slate-500">
          <span
            className="w-4 h-4 rounded border border-slate-300 shrink-0"
            style={{ background: look.color ? cssColor(look.color) : fallbackColor.css }}
          />
          {look.color
            ? `Aktuálne: ${TEXT_COLOR_LABELS[look.color as keyof typeof TEXT_COLOR_LABELS] ?? look.color.toUpperCase()} (vlastná)`
            : `Aktuálne: ${fallbackColor.label} (predvolená podľa štýlu a pozadia bloku)`}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <ColorChoices
            options={TEXT_COLOR_LABELS}
            value={look.color ?? ""}
            fallback={fallbackColor.token}
            onChange={(color) => onChange({ color })}
          />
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
        <div className="flex flex-wrap items-center gap-2 mt-2">
          <button
            type="button"
            onClick={() => setCopied(current)}
            className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs text-slate-600 hover:bg-brand-50 hover:text-brand-700"
          >
            {copied === current ? "✓ Skopírovaná" : "Kopírovať farbu"}
          </button>
          {copied && copied !== look.color && (
            <button
              type="button"
              onClick={() => onChange({ color: copied })}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs text-slate-600 hover:bg-brand-50 hover:text-brand-700"
            >
              <span className="w-3.5 h-3.5 rounded border border-slate-300" style={{ background: cssColor(copied) }} />
              Vložiť farbu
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
    case "gifts":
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
/** Skopírovaná farba textu (token z palety alebo `#rrggbb`) — na vloženie do iného textu. */
const ColorClipboard = createContext<[string | null, (color: string) => void]>([null, () => {}]);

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
  const colorClipboard = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  /** Stiahne aktuálny obsah editora (aj neuložený) ako JSON. */
  function handleExport() {
    const data = { kind: "wedding-main-page", version: 1, exportedAt: new Date().toISOString(), page };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `hlavna-stranka-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  /**
   * Načíta JSON z exportu do editora; fotky z iného úložiska (napr. z lokálu)
   * server skopíruje k sebe. Na stránku ide až po kliknutí na Uložiť.
   */
  async function handleImport(file: File) {
    let raw: unknown;
    try {
      raw = JSON.parse(await file.text());
    } catch {
      setMessage({ kind: "error", text: "Súbor nie je platný JSON." });
      return;
    }
    // Export má obal { kind, page }; prijmeme aj holý obsah stránky.
    const content = raw && typeof raw === "object" && "page" in raw ? (raw as { page: unknown }).page : raw;
    if (!sanitizePage(content)) {
      setMessage({ kind: "error", text: "Súbor neobsahuje obsah hlavnej stránky." });
      return;
    }
    setMessage({ kind: "ok", text: "Importujem a kopírujem fotky…" });
    startTransition(async () => {
      try {
        const { page: imported, copied, failed } = await prepareImport(content);
        setPage(imported);
        setOpenId(null);
        const photos = copied > 0 ? ` Skopírované súbory fotiek: ${copied}.` : "";
        setMessage(
          failed > 0
            ? {
                kind: "error",
                text: `Načítané, ale ${failed} súborov fotiek sa nepodarilo skopírovať (ostali odkazy na pôvodné úložisko).${photos} Skontroluj náhľad a klikni na Uložiť.`,
              }
            : { kind: "ok", text: `Načítané zo súboru (${imported.blocks.length} blokov).${photos} Skontroluj náhľad a klikni na Uložiť.` },
        );
      } catch (err) {
        setMessage({ kind: "error", text: err instanceof Error ? err.message : "Import zlyhal." });
      }
    });
  }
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
    setBlocks((blocks) =>
      blocks.map((b) => {
        if (b.id !== id) return b;
        // Premenovanie bloku zmení aj položku v menu, kým ju admin nepremenoval zvlášť.
        const syncNav = patch.name !== undefined && patch.navLabel === undefined && b.navLabel && b.navLabel === b.name.slice(0, 40);
        return { ...b, ...patch, ...(syncNav ? { navLabel: patch.name!.slice(0, 40) } : {}) };
      }),
    );
  }

  /** Všetky viditeľné bloky, ktoré ešte nie sú v menu, doň pridá. */
  function addAllToNav() {
    setBlocks((blocks) => {
      const next = [...blocks];
      next.forEach((b, i) => {
        if (!b.hidden && !b.navLabel) next[i] = inNav(b, next);
      });
      return next;
    });
  }

  function addBlock() {
    const t = BLOCK_TEMPLATES.find((x) => x.id === template) ?? BLOCK_TEMPLATES[0];
    const created = t.create();
    setBlocks((blocks) => {
      // Každý nový blok ide rovno do horného menu (vypnúť sa dá v nastaveniach bloku).
      const block = inNav(created, blocks);
      // Nový blok pod práve otvorený, inak na koniec.
      const at = blocks.findIndex((b) => b.id === openId);
      if (at < 0) return [...blocks, block];
      return [...blocks.slice(0, at + 1), block, ...blocks.slice(at + 1)];
    });
    setOpenId(created.id);
  }

  function duplicateBlock(index: number) {
    const original = page.blocks[index];
    const clone = cloneBlock(original);
    // Kópia ide do menu pod rovnakou položkou ako originál (ak tam bol), s vlastným odkazom.
    const copy = original.navLabel ? inNav({ ...clone, navLabel: original.navLabel }, page.blocks) : clone;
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

  /** Ťahanie fotky vybraného bloku v náhľade → ručný posun (offsetX / offsetY). */
  function handlePhotoDrag(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-photo-drag]");
    const [id, at] = el?.dataset.photoDrag?.split(":") ?? [];
    const index = Number(at);
    const photo = page.blocks.find((b) => b.id === id)?.style.photos[index];
    if (!photo) return;
    e.preventDefault();
    const start = { x: e.clientX, y: e.clientY, offsetX: photo.offsetX, offsetY: photo.offsetY };
    const clamp = (v: number) => Math.round(Math.min(MAX_PHOTO_OFFSET, Math.max(-MAX_PHOTO_OFFSET, v)));
    const onMove = (ev: PointerEvent) =>
      setBlocks((blocks) =>
        blocks.map((b) =>
          b.id === id
            ? {
                ...b,
                style: {
                  ...b.style,
                  photos: b.style.photos.map((p, i) =>
                    i === index
                      ? {
                          ...p,
                          offsetX: clamp(start.offsetX + ev.clientX - start.x),
                          offsetY: clamp(start.offsetY + ev.clientY - start.y),
                        }
                      : p,
                  ),
                },
              }
            : b,
        ),
      );
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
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
    <ColorClipboard.Provider value={colorClipboard}>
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
          <button
            type="button"
            onClick={handleExport}
            title="Stiahne obsah stránky z editora ako súbor .json (napr. na prenos z lokálu na produkciu)"
            className="px-4 py-2 rounded-full border border-slate-200 bg-white text-slate-600 text-sm hover:bg-slate-50"
          >
            Exportovať
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => importRef.current?.click()}
            title="Načíta obsah stránky zo súboru .json do editora — uloží sa až tlačidlom Uložiť"
            className="px-4 py-2 rounded-full border border-slate-200 bg-white text-slate-600 text-sm hover:bg-slate-50 disabled:opacity-40"
          >
            Importovať
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void handleImport(file);
            }}
          />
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
              <div className="flex-1 min-w-0">
                <Picker
                  value={template}
                  onChange={(v) => v && setTemplate(v)}
                  options={BLOCK_TEMPLATES.map((t) => ({ value: t.id, label: t.label }))}
                  searchPlaceholder="Hľadať blok…"
                  ariaLabel="Šablóna bloku"
                  className={`${inputClass} w-full`}
                />
              </div>
              <button
                type="button"
                onClick={addBlock}
                className="shrink-0 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium"
              >
                Pridať
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Pridá sa pod práve otvorený blok (alebo na koniec) a rovno aj do horného menu. Poradie zmeníš šípkami.
            </p>
            {page.blocks.some((b) => !b.hidden && !b.navLabel) && (
              <button type="button" onClick={addAllToNav} className={`${addButton} mt-3`}>
                + Pridať všetky bloky do horného menu ({page.blocks.filter((b) => !b.hidden && !b.navLabel).length})
              </button>
            )}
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
            onPointerDown={handlePhotoDrag}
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
    </ColorClipboard.Provider>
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
            {block.style.show === "desktop" ? " · 📵 nie na mobile" : block.style.show === "mobile" ? " · 📱 iba mobil" : ""}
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
            <div className="col-span-2 sm:col-span-1 space-y-1.5">
              <label className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-500">
                <input
                  type="checkbox"
                  checked={Boolean(block.navLabel)}
                  onChange={(e) =>
                    onChange(
                      e.target.checked
                        ? { navLabel: block.name.slice(0, 40) || "Blok", anchor: block.anchor || slugify(block.name) }
                        : { navLabel: "" },
                    )
                  }
                  className="w-4 h-4 accent-brand-500"
                />
                Zobraziť v hornom menu
              </label>
              {block.navLabel && (
                <input
                  type="text"
                  value={block.navLabel}
                  maxLength={40}
                  aria-label="Text položky v hornom menu"
                  onChange={(e) => onChange({ navLabel: e.target.value || " " })}
                  onBlur={(e) => !e.target.value.trim() && onChange({ navLabel: block.name.slice(0, 40) || "Blok" })}
                  className={inputClass}
                />
              )}
            </div>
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
              <SelectField
                label="Odsadenie na mobile"
                value={block.style.mobilePadding}
                options={MOBILE_PADDING_LABELS}
                onChange={(v) => setStyle({ mobilePadding: v })}
              />
              <div className="col-span-2">
                <SelectField label="Zobraziť blok" value={block.style.show} options={VISIBILITY_LABELS} onChange={(v) => setStyle({ show: v })} />
              </div>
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
          <Section title="Fotky bloku">
            {block.style.photos.some((p) => p.layout === "background") && (
              <>
                <Label text="Farba závoja (fotky na pozadí)">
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
                {block.style.photos.filter((p) => p.layout === "background").length > 1 && (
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
              aspect={(p) => blockPhotoAspect(block.style, p)}
              create={newBlockPhoto}
              extra={(p, update) => <BlockPhotoFields photo={p} onChange={update} />}
              hint="Každá fotka má vlastné umiestnenie. Na pozadí sa ukážu najviac 4 vedľa seba (na mobile iba prvá)."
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
                  dark={isDarkBlock(block.style)}
                  isFirst={i === 0}
                  isLast={i === block.elements.length - 1}
                  onChange={(next) => setElements(replaceAt(block.elements, i, next))}
                  onMove={(dir) => setElements(move(block.elements, i, dir))}
                  onDelete={() => setElements(removeAt(block.elements, i))}
                />
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <div className="flex-1 min-w-0">
                <Picker
                  value={elementType}
                  onChange={(v) => v && setElementType(v)}
                  options={(Object.keys(ELEMENT_LABELS) as ElementType[]).map((t) => ({ value: t, label: ELEMENT_LABELS[t] }))}
                  searchPlaceholder="Hľadať prvok…"
                  ariaLabel="Typ prvku"
                  className={`${inputClass} w-full`}
                />
              </div>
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
  dark,
  isFirst,
  isLast,
  onChange,
  onMove,
  onDelete,
}: {
  element: PageElement;
  /** Blok má tmavé pozadie (→ svetlý text). */
  dark: boolean;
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
          {element.show && element.show !== "all" && (
            <span className="block text-[11px] text-slate-400">
              {element.show === "desktop" ? "📵 skryté na mobile" : "📱 iba na mobile"}
            </span>
          )}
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
          <ElementFields element={element} dark={dark} onChange={onChange} />
          <SelectField
            label="Zobraziť prvok"
            value={element.show ?? "all"}
            options={VISIBILITY_LABELS}
            onChange={(v) => {
              const { show: _old, ...rest } = element;
              void _old;
              onChange((v === "all" ? rest : { ...rest, show: v }) as PageElement);
            }}
          />
        </div>
      )}
    </div>
  );
}

const FORMAT_HINT = "Tip: *text* = zvýraznené (kurzíva vo farbe), **text** = tučné.";

function ElementFields({
  element: e,
  dark,
  onChange,
}: {
  element: PageElement;
  dark: boolean;
  onChange: (next: PageElement) => void;
}) {
  switch (e.type) {
    case "eyebrow":
      return (
        <>
          <TextField label="Text" value={e.text} onChange={(text) => onChange({ ...e, text })} />
          <TextLookFields look={e} fallbackColor={defaultTextColor(e, dark)} onChange={(patch) => onChange({ ...e, ...patch })} />
        </>
      );

    case "date":
    case "badge":
      return (
        <>
          <TextField label="Text" value={e.text} onChange={(text) => onChange({ ...e, text })} />
          <TextLookFields look={e} fallbackColor={defaultTextColor(e, dark)} onChange={(patch) => onChange({ ...e, ...patch })} />
        </>
      );

    case "heading":
      return (
        <>
          <TextField label="Text" value={e.text} onChange={(text) => onChange({ ...e, text })} hint={FORMAT_HINT} />
          <SelectField label="Štýl nadpisu" value={e.size} options={HEADING_SIZE_LABELS} onChange={(size) => onChange({ ...e, size })} />
          <TextLookFields look={e} fallbackColor={defaultTextColor(e, dark)} onChange={(patch) => onChange({ ...e, ...patch })} />
        </>
      );

    case "text":
      return (
        <>
          <AreaField label="Text" value={e.text} onChange={(text) => onChange({ ...e, text })} hint={FORMAT_HINT} />
          <SelectField label="Veľkosť" value={e.size} options={TEXT_SIZE_LABELS} onChange={(size) => onChange({ ...e, size })} />
          <TextLookFields look={e} fallbackColor={defaultTextColor(e, dark)} onChange={(patch) => onChange({ ...e, ...patch })} />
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

    case "gifts":
      return (
        <>
          <SelectField
            label="Stĺpce na počítači"
            value={String(e.columns) as "2" | "3" | "4"}
            options={{ "2": "2", "3": "3", "4": "4" }}
            onChange={(v) => onChange({ ...e, columns: Number(v) as 2 | 3 | 4 })}
          />
          <GiftsFields items={e.items} onChange={(items) => onChange({ ...e, items })} />
        </>
      );

    case "swatches":
      return (
        <>
          <SelectField
            label="Vzhľad"
            value={e.variant}
            options={SWATCH_VARIANT_LABELS}
            onChange={(variant) => onChange({ ...e, variant })}
          />
          {(e.variant === "columns" || e.variant === "rows") && (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={e.bleed}
                onChange={(ev) => onChange({ ...e, bleed: ev.target.checked })}
                className="w-4 h-4 accent-brand-500"
              />
              Cez celú šírku bloku (bez odsadenia zo strán)
            </label>
          )}
          {(e.variant === "circles" || e.variant === "squares") && (
          <div className="grid grid-cols-2 gap-3">
            <SelectField
              label="V riadku na počítači"
              value={String(e.perRow)}
              options={Object.fromEntries([["0", "Všetky v jednom"], ...[2, 3, 4, 5, 6, 7, 8].map((v) => [String(v), String(v)])])}
              onChange={(v) => onChange({ ...e, perRow: Number(v) })}
            />
            <SelectField
              label="V riadku na mobile"
              value={String(e.mobilePerRow)}
              options={Object.fromEntries([["0", "Automaticky rovnomerne"], ...[1, 2, 3, 4, 5, 6].map((v) => [String(v), String(v)])])}
              onChange={(v) => onChange({ ...e, mobilePerRow: Number(v) })}
            />
          </div>
          )}
          <SwatchFields items={e.items} onChange={(items) => onChange({ ...e, items })} />
        </>
      );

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
            create={(img) => img}
            extra={(img, update) => (
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={img.mobile}
                  onChange={(ev) => update({ mobile: ev.target.checked })}
                  className="w-4 h-4 accent-brand-500"
                />
                Zobraziť na mobile
              </label>
            )}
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
function blockPhotoAspect(style: BlockStyle, photo: BlockPhoto): number {
  if (photo.layout !== "background") {
    if (photo.frame === "plain" && photo.width && photo.height) return photo.width / photo.height;
    return photo.frame === "arch" ? 3 / 4 : 4 / 5;
  }
  const columns = Math.min(Math.max(style.photos.filter((p) => p.layout === "background").length, 1), 4);
  const height = style.padding === "xl" ? 900 : style.padding === "lg" ? 600 : 450;
  return 1400 / columns / height;
}

/** Približný tvar bloku s fotkou na pozadí na mobile (úzky a vysoký). */
const MOBILE_BG_ASPECT = 9 / 16;

/** Nová fotka bloku: ďalšia fotka ide na opačnú stranu ako predchádzajúca. */
function newBlockPhoto(img: PageImage, existing: BlockPhoto[]): BlockPhoto {
  const last = existing[existing.length - 1];
  const opposite: Partial<Record<BlockPhotoLayout, BlockPhotoLayout>> = {
    right: "left",
    left: "right",
    "right-center": "left-center",
    "left-center": "right-center",
  };
  return {
    ...img,
    layout: last ? (opposite[last.layout] ?? last.layout) : "right",
    frame: last?.frame ?? "plain",
    size: 100,
    offsetX: 0,
    offsetY: 0,
    rotate: last?.frame === "polaroid" ? -(last.rotate || -3) : 0,
    veil: "brand-50",
    veilOpacity: 0,
    mobileCrop: null,
  };
}

/** Umiestnenie, tvar, veľkosť a posun jednej fotky bloku. */
function BlockPhotoFields({ photo, onChange }: { photo: BlockPhoto; onChange: (patch: Partial<BlockPhoto>) => void }) {
  const mobile = (
    <label className="flex items-center gap-2 text-sm text-slate-700">
      <input
        type="checkbox"
        checked={photo.mobile}
        onChange={(e) => onChange({ mobile: e.target.checked })}
        className="w-4 h-4 accent-brand-500"
      />
      Zobraziť na mobile
    </label>
  );
  if (photo.layout === "background") {
    return (
      <div className="space-y-2">
        <SelectField
          label="Umiestnenie"
          value={photo.layout}
          options={PHOTO_LAYOUT_LABELS}
          onChange={(layout) => onChange({ layout })}
        />
        {mobile}
        <span className="block text-xs text-slate-400">Na mobile sa z fotiek na pozadí ukáže iba prvá zaškrtnutá.</span>
        {photo.mobile && (
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={photo.mobileCrop !== null}
              onChange={(e) =>
                onChange({ mobileCrop: e.target.checked ? { x: photo.x, y: photo.y, zoom: photo.zoom } : null })
              }
              className="w-4 h-4 accent-brand-500"
            />
            Iný výrez na mobile
          </label>
        )}
        {photo.mobile && photo.mobileCrop && (
          <div className="flex gap-3 items-start rounded-xl bg-white/70 border border-brand-100 p-2">
            <div className="shrink-0 text-center">
              <ImageAdjuster
                image={{ ...photo, ...photo.mobileCrop }}
                aspect={MOBILE_BG_ASPECT}
                onChange={(next) => onChange({ mobileCrop: { x: next.x, y: next.y, zoom: next.zoom } })}
              />
              <span className="block text-[11px] text-slate-400 mt-1">Mobil (približne)</span>
            </div>
            <Label text={`Priblíženie na mobile ${photo.mobileCrop.zoom.toFixed(2)}×`} className="flex-1 min-w-0">
              <input
                type="range"
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={0.05}
                value={photo.mobileCrop.zoom}
                onChange={(e) => {
                  const next = zoomAtCenter({ ...photo, ...photo.mobileCrop! }, Number(e.target.value), MOBILE_BG_ASPECT);
                  onChange({ mobileCrop: { x: next.x, y: next.y, zoom: next.zoom } });
                }}
                className="w-full accent-brand-500"
              />
              <span className="block text-xs text-slate-400 mt-1">
                Náhľad vpravo ukazuje počítač — mobil skontroluj na telefóne.
              </span>
            </Label>
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {mobile}
      <div className="grid grid-cols-2 gap-2">
        <SelectField
          label="Umiestnenie"
          value={photo.layout}
          options={PHOTO_LAYOUT_LABELS}
          onChange={(layout) => onChange({ layout })}
        />
        <SelectField
          label="Tvar"
          value={photo.frame}
          options={PHOTO_FRAME_LABELS}
          // Polaroid pôsobí najlepšie mierne naklonený.
          onChange={(frame) => onChange(frame === "polaroid" && photo.rotate === 0 ? { frame, rotate: -3 } : { frame })}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Label text={`Veľkosť ${photo.size} %`}>
          <input
            type="range"
            min={MIN_PHOTO_SIZE}
            max={MAX_PHOTO_SIZE}
            step={5}
            value={photo.size}
            onChange={(e) => onChange({ size: Number(e.target.value) })}
            onDoubleClick={() => onChange({ size: 100 })}
            className="w-full accent-brand-500"
          />
        </Label>
        <Label text={`Naklonenie ${photo.rotate > 0 ? "+" : ""}${photo.rotate}°`}>
          <input
            type="range"
            min={-MAX_PHOTO_ROTATE}
            max={MAX_PHOTO_ROTATE}
            step={1}
            value={photo.rotate}
            onChange={(e) => onChange({ rotate: Number(e.target.value) })}
            onDoubleClick={() => onChange({ rotate: 0 })}
            className="w-full accent-brand-500"
          />
        </Label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Label text={`Posun ↔ ${photo.offsetX} px`}>
          <input
            type="range"
            min={-MAX_PHOTO_OFFSET}
            max={MAX_PHOTO_OFFSET}
            step={1}
            value={photo.offsetX}
            onChange={(e) => onChange({ offsetX: Number(e.target.value) })}
            onDoubleClick={() => onChange({ offsetX: 0 })}
            className="w-full accent-brand-500"
          />
        </Label>
        <Label text={`Posun ↕ ${photo.offsetY} px`}>
          <input
            type="range"
            min={-MAX_PHOTO_OFFSET}
            max={MAX_PHOTO_OFFSET}
            step={1}
            value={photo.offsetY}
            onChange={(e) => onChange({ offsetY: Number(e.target.value) })}
            onDoubleClick={() => onChange({ offsetY: 0 })}
            className="w-full accent-brand-500"
          />
        </Label>
      </div>
      <Label text={`Závoj ${photo.veilOpacity} %${photo.veilOpacity === 0 ? " (bez závoja)" : ""}`}>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={photo.veilOpacity}
          onChange={(e) => onChange({ veilOpacity: Number(e.target.value) })}
          onDoubleClick={() => onChange({ veilOpacity: 0 })}
          className="w-full accent-brand-500"
        />
      </Label>
      {photo.veilOpacity > 0 && (
        <ColorChoices options={VEIL_LABELS} value={photo.veil} onChange={(veil) => onChange({ veil })} />
      )}
      {(photo.offsetX !== 0 || photo.offsetY !== 0) && (
        <button
          type="button"
          onClick={() => onChange({ offsetX: 0, offsetY: 0 })}
          className="text-xs font-medium text-brand-700 hover:text-brand-900 underline"
        >
          Vrátiť na miesto
        </button>
      )}
    </div>
  );
}

/** Fotky nahrané priamo v editore (mimo galérie) + výrez každej z nich. */
function ImagesField<T extends PageImage>({
  images,
  onChange,
  aspect,
  hint,
  create,
  extra,
}: {
  images: T[];
  onChange: (images: T[]) => void;
  /** Pomer strán rámu — rovnaký pre všetky fotky alebo podľa fotky. */
  aspect: number | ((img: T) => number);
  hint?: string;
  /** Z nahranej fotky spraví položku zoznamu (napr. doplní nastavenia fotky bloku). */
  create: (img: PageImage, existing: T[]) => T;
  /** Ďalšie nastavenia pod každou fotkou. */
  extra?: (img: T, update: (patch: Partial<T>) => void) => ReactNode;
}) {
  const weddingId = useContext(WeddingContext);
  const fileRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFiles(files: File[]) {
    if (files.length === 0) return;
    setError(null);
    setProgress(`Nahrávam 0 / ${files.length}…`);
    const uploaded: T[] = [];
    const { failed, lastError } = await uploadMany(
      files,
      (file) => uploadFiles(file, weddingId, { kind: "page" }),
      (done) => setProgress(`Nahrávam ${done} / ${files.length}…`),
      (f) =>
        uploaded.push(
          create(
            { url: f.url, thumbUrl: f.thumbUrl, width: f.width, height: f.height, x: 50, y: 50, zoom: 1, mobile: true },
            [...images, ...uploaded],
          ),
        ),
    );
    setProgress(null);
    if (failed > 0) setError(`${failed} ${failed === 1 ? "fotka sa nenahrala" : "fotky sa nenahrali"}: ${lastError}`);
    if (uploaded.length > 0) onChange([...images, ...uploaded]);
  }

  return (
    <div className="space-y-3">
      {images.map((img, i) => (
        <div key={img.url} className={extra ? "pb-3 border-b border-brand-100 last:border-0 space-y-3" : ""}>
          <div className="flex gap-3 items-start">
            <ImageAdjuster
              image={img}
              aspect={typeof aspect === "number" ? aspect : aspect(img)}
              onChange={(next) => onChange(replaceAt(images, i, { ...img, ...next }))} />
            <div className="flex-1 min-w-0 space-y-2">
              <Label text={`Priblíženie ${img.zoom.toFixed(2)}× (menej ako 1 = oddialené)`}>
                <input
                  type="range"
                  min={MIN_ZOOM}
                  max={MAX_ZOOM}
                  step={0.05}
                  value={img.zoom}
                  onChange={(e) =>
                    onChange(
                      replaceAt(images, i, zoomAtCenter(img, Number(e.target.value), typeof aspect === "number" ? aspect : aspect(img))),
                    )
                  }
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
          {/* Ďalšie nastavenia fotky na celú šírku pod náhľadom. */}
          {extra?.(img, (patch) => onChange(replaceAt(images, i, { ...img, ...patch })))}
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

/**
 * Zmena priblíženia okolo stredu rámu: bod fotky v strede ostane v strede
 * (inak by sa fotka zmenšovala k okraju podľa `x` / `y`). Pri oddialení pod
 * veľkosť rámu sa fotka drží v ráme.
 */
function zoomAtCenter<T extends PageImage>(img: T, zoom: number, aspect: number): T {
  const fw = aspect * 100;
  const fh = 100;
  const before = imageBox(img, fw, fh);
  const after = imageBox({ ...img, zoom }, fw, fh);
  const axis = (pos: number, frame: number, size: number, nextSize: number) => {
    const free = frame - nextSize;
    if (Math.abs(free) < 0.01) return pos;
    const left = ((frame - size) * pos) / 100;
    const u = (frame / 2 - left) / size; // bod fotky v strede rámu (0–1)
    const nextLeft = frame / 2 - u * nextSize;
    return Math.round(Math.min(100, Math.max(0, (nextLeft / free) * 100)) * 10) / 10;
  };
  return {
    ...img,
    zoom,
    x: axis(img.x, fw, before.width, after.width),
    y: axis(img.y, fh, before.height, after.height),
  };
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
  const latest = useRef({ image, onChange, aspect });
  useEffect(() => {
    latest.current = { image, onChange, aspect };
  });
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { image: img, onChange: change, aspect: ratio } = latest.current;
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, img.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08)));
      change(zoomAtCenter(img, Math.round(zoom * 100) / 100, ratio));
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

/**
 * Odporúčané zdroje vlastných piktogramov: zadarmo, licencia bez povinného
 * uvádzania autora (MIT/ISC), SVG na stiahnutie, čiarový štýl ako vstavané.
 */
const GIFT_ICON_SOURCES = [
  { name: "Lucide", url: "https://lucide.dev/icons/" },
  { name: "Tabler Icons", url: "https://tabler.io/icons" },
  { name: "Phosphor", url: "https://phosphoricons.com/" },
];

function GiftsFields({ items, onChange }: { items: GiftItem[]; onChange: (items: GiftItem[]) => void }) {
  const weddingId = useContext(WeddingContext);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadFor, setUploadFor] = useState<number | null>(null);
  const [uploading, setUploading] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const unused = GIFT_PRESETS.filter((p) => !items.some((it) => it.title === p.title));

  async function handleIcon(file: File | undefined) {
    const index = uploadFor;
    if (!file || index === null) return;
    setError(null);
    setUploading(index);
    try {
      const iconUrl = await uploadIcon(file, weddingId);
      onChange(replaceAt(items, index, { ...items[index], iconUrl, tint: items[index].tint ?? true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Piktogram sa nepodarilo nahrať.");
    } finally {
      setUploading(null);
    }
  }

  return (
    <div className="space-y-3">
      {items.map((gift, i) => {
        const set = (patch: Partial<GiftItem>) => onChange(replaceAt(items, i, { ...gift, ...patch }));
        return (
          <div key={i} className="p-3 rounded-xl border border-slate-200 bg-white space-y-2">
            <div className="flex items-center gap-1">
              <span className="w-9 h-9 shrink-0 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center">
                <GiftPictogram gift={gift} className="w-5 h-5" />
              </span>
              <input
                type="text"
                value={gift.title}
                placeholder="Nadpis (napr. Obálka)"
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
              value={gift.text}
              rows={2}
              placeholder="Krátky text"
              onChange={(e) => set({ text: e.target.value })}
              className={`${inputClass} resize-y`}
            />
            <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Piktogram">
              {GIFT_ICONS.map((icon) => (
                <button
                  key={icon}
                  type="button"
                  role="radio"
                  aria-checked={!gift.iconUrl && gift.icon === icon}
                  title={GIFT_ICON_LABELS[icon]}
                  onClick={() => set({ icon, iconUrl: "" })}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                    !gift.iconUrl && gift.icon === icon
                      ? "bg-brand-600 text-white"
                      : "text-slate-500 hover:bg-brand-50 hover:text-brand-700"
                  }`}
                >
                  <GiftIcon icon={icon} className="w-5 h-5" />
                </button>
              ))}
              <button
                type="button"
                role="radio"
                aria-checked={Boolean(gift.iconUrl)}
                disabled={uploading !== null}
                onClick={() => {
                  setUploadFor(i);
                  fileRef.current?.click();
                }}
                title="Nahrať vlastný piktogram (PNG, WebP alebo SVG s priehľadným pozadím)"
                className={`h-8 px-2.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 ${
                  gift.iconUrl ? "bg-brand-600 text-white" : "border border-dashed border-brand-300 text-brand-700 hover:bg-brand-50"
                }`}
              >
                {uploading === i ? "Nahrávam…" : gift.iconUrl ? "Vlastný ✓ (zmeniť)" : "+ Vlastný"}
              </button>
            </div>
            {gift.iconUrl && (
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={gift.tint !== false}
                  onChange={(e) => set({ tint: e.target.checked })}
                  className="w-4 h-4 accent-brand-500"
                />
                Zafarbiť farbou témy (pre jednofarebné ikony s priehľadným pozadím)
              </label>
            )}
          </div>
        );
      })}
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/webp,image/svg+xml,image/jpeg"
        className="hidden"
        onChange={(e) => {
          void handleIcon(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {error && <p className="text-xs text-red-700">{error}</p>}
      <p className="text-xs text-slate-500 leading-relaxed">
        💡 Vlastné piktogramy zadarmo (stiahni <strong>SVG</strong>, nahraj cez „+ Vlastný“):{" "}
        {GIFT_ICON_SOURCES.map((src, i) => (
          <span key={src.url}>
            {i > 0 && ", "}
            <a href={src.url} target="_blank" rel="noopener noreferrer" className="text-brand-700 underline hover:text-brand-900">
              {src.name}
            </a>
          </span>
        ))}
        . Majú rovnaký čiarový štýl ako vstavané a so zapnutým „Zafarbiť farbou témy“ ladia s paletou. Hľadaj po
        anglicky — <em>envelope, gift, wallet, plane, piggy bank</em>.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={addButton}
          onClick={() => onChange([...items, { icon: "envelope", title: "", text: "" }])}
        >
          + Položka
        </button>
        {unused.length > 0 && (
          <Picker<number>
            value={null}
            onChange={(i) => {
              const preset = i === null ? undefined : unused[i];
              if (preset) onChange([...items, { ...preset }]);
            }}
            options={unused.map((p, i) => ({ value: i, label: p.title }))}
            placeholder="+ Vtipný text z návrhov…"
            searchPlaceholder="Hľadať návrh…"
            ariaLabel="Vtipný text z návrhov"
            minWidth={280}
            className="px-3 py-1.5 rounded-full border border-dashed border-brand-300 text-brand-700 text-xs font-medium bg-white hover:bg-brand-50"
          />
        )}
      </div>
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
