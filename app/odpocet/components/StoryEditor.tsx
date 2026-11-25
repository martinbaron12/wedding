"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { FONTS, fontFamily, type CountdownData } from "../lib/designs";
import {
  BLOCK_INFO,
  BLOCK_ORDER,
  MAX_BLOCKS,
  newBlock,
  newBlockId,
  STORY_THEMES,
  type StoryBlock,
  type StoryBlockType,
  type StoryDoc,
  type StoryTheme,
  type TextLook,
} from "../lib/story";
import StoryView, { roleColor } from "./StoryView";
import { uploadCountdownPhoto } from "./upload-image";

type Panel = "blocks" | "look";

/** Aktuálny štýl pre ovládače blokov (farby na výber pri texte). */
const ThemeContext = createContext<StoryTheme | null>(null);

/**
 * Editor vlastnej stránky z malých blokov: vľavo bloky a vzhľad, vpravo
 * živý náhľad v telefóne (kliknutím do náhľadu sa vyberie blok).
 */
export default function StoryEditor({
  data,
  doc,
  onChange,
  actions,
}: {
  data: CountdownData;
  doc: StoryDoc;
  onChange: (doc: StoryDoc) => void;
  actions?: ReactNode;
}) {
  const [panel, setPanel] = useState<Panel>("blocks");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [desktop, setDesktop] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const setBlocks = (update: (blocks: StoryBlock[]) => StoryBlock[]) =>
    onChange({ ...doc, blocks: update(doc.blocks) });
  const updateBlock = (id: string, patch: Partial<StoryBlock>) =>
    setBlocks((bs) =>
      bs.map((b) => (b.id === id ? ({ ...b, ...patch } as StoryBlock) : b)),
    );
  const setTheme = (patch: Partial<StoryTheme>) =>
    onChange({ ...doc, theme: { ...doc.theme, ...patch } });

  const add = (type: StoryBlockType) => {
    if (doc.blocks.length >= MAX_BLOCKS) return;
    const block = newBlock(type);
    setBlocks((bs) => {
      const at = bs.findIndex((b) => b.id === selectedId);
      return at < 0
        ? [...bs, block]
        : [...bs.slice(0, at + 1), block, ...bs.slice(at + 1)];
    });
    select(block.id);
  };

  const move = (id: string, dir: -1 | 1) =>
    setBlocks((bs) => {
      const i = bs.findIndex((b) => b.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= bs.length) return bs;
      const next = [...bs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const duplicate = (id: string) => {
    const b = doc.blocks.find((x) => x.id === id);
    if (!b || doc.blocks.length >= MAX_BLOCKS) return;
    const copy = { ...structuredClone(b), id: newBlockId() };
    setBlocks((bs) => {
      const i = bs.findIndex((x) => x.id === id);
      return [...bs.slice(0, i + 1), copy, ...bs.slice(i + 1)];
    });
    setSelectedId(copy.id);
  };

  const remove = (id: string) => {
    setBlocks((bs) => bs.filter((b) => b.id !== id));
    setSelectedId(null);
  };

  /** Vyberie blok a ukáže ho v zozname aj v náhľade. */
  const select = (id: string) => {
    setSelectedId(id);
    setPanel("blocks");
    setTimeout(() => {
      listRef.current
        ?.querySelector(`[data-row="${id}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      const preview = previewRef.current;
      const el = preview?.querySelector<HTMLElement>(`[data-story-id="${id}"]`);
      if (preview && el) {
        const top =
          el.getBoundingClientRect().top -
          preview.getBoundingClientRect().top +
          preview.scrollTop -
          80;
        preview.scrollTo({ top, behavior: "smooth" });
      }
    }, 0);
  };

  return (
    <ThemeContext.Provider value={doc.theme}>
      <div className="grid gap-6 lg:grid-cols-[400px_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_390px_minmax(0,1fr)] items-start">
        {/* Ovládanie */}
        <div className="rounded-3xl bg-white border border-slate-200 shadow-sm overflow-hidden lg:sticky lg:top-4">
          <div className="xl:hidden flex p-1.5 gap-1 border-b border-slate-100 bg-slate-50/60">
            {(
              [
                ["blocks", "🧱 Bloky"],
                ["look", "🎨 Vzhľad"],
              ] as [Panel, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPanel(id)}
                className={`flex-1 min-h-10 rounded-2xl text-sm font-medium transition ${panel === id ? "bg-white shadow-sm text-slate-900" : "text-slate-500 hover:text-slate-800"}`}
              >
                {label}
              </button>
            ))}
          </div>

          <PanelTitle>🧱 Bloky</PanelTitle>
          <div
            ref={listRef}
            className="p-3 sm:p-4 lg:max-h-[calc(var(--evh,100vh)-9rem)] lg:overflow-y-auto"
          >
            <div className={panel === "blocks" ? "" : "hidden xl:block"}>
              <div className="grid gap-2">
                {doc.blocks.map((b, i) => {
                  const open = b.id === selectedId;
                  return (
                    <div
                      key={b.id}
                      data-row={b.id}
                      className={`rounded-2xl border transition ${open ? "border-slate-900 shadow-md" : "border-slate-200 hover:border-slate-300"}`}
                    >
                      <div className="flex items-center gap-1 pl-3 pr-1.5 py-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            open ? setSelectedId(null) : select(b.id)
                          }
                          className="flex-1 min-w-0 min-h-9 flex items-center gap-2.5 text-left"
                        >
                          <span
                            className="w-7 text-center text-base"
                            aria-hidden="true"
                          >
                            {BLOCK_INFO[b.type].icon}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-medium text-slate-800">
                              {BLOCK_INFO[b.type].label}
                            </span>
                            <span className="block text-xs text-slate-400 truncate">
                              {summary(b, data)}
                            </span>
                          </span>
                        </button>
                        <Mini
                          label="Vyššie"
                          disabled={i === 0}
                          onClick={() => move(b.id, -1)}
                        >
                          ↑
                        </Mini>
                        <Mini
                          label="Nižšie"
                          disabled={i === doc.blocks.length - 1}
                          onClick={() => move(b.id, 1)}
                        >
                          ↓
                        </Mini>
                        <Mini
                          label="Duplikovať"
                          onClick={() => duplicate(b.id)}
                        >
                          ⧉
                        </Mini>
                        <Mini label="Zmazať" onClick={() => remove(b.id)}>
                          ✕
                        </Mini>
                      </div>
                      {open && (
                        <div className="border-t border-slate-100 p-3">
                          <BlockSettings
                            block={b}
                            onChange={(patch) => updateBlock(b.id, patch)}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
                {!doc.blocks.length && (
                  <p className="text-sm text-slate-400 p-2">
                    Stránka je prázdna — pridaj prvý blok.
                  </p>
                )}

                <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Pridať blok {selectedId ? "pod vybraný" : "na koniec"}
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {BLOCK_ORDER.map((type) => (
                    <button
                      key={type}
                      type="button"
                      title={BLOCK_INFO[type].hint}
                      onClick={() => add(type)}
                      disabled={doc.blocks.length >= MAX_BLOCKS}
                      className="min-h-16 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white hover:border-slate-400 text-xs text-slate-700 flex flex-col items-center justify-center gap-1 transition disabled:opacity-40"
                    >
                      <span className="text-lg leading-none" aria-hidden="true">
                        {BLOCK_INFO[type].icon}
                      </span>
                      {BLOCK_INFO[type].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {panel === "look" && (
              <div className="xl:hidden">
                <LookPanel theme={doc.theme} onChange={setTheme} />
              </div>
            )}
          </div>
        </div>

        {/* Vzhľad — na širokej obrazovke vpravo od náhľadu */}
        <div className="hidden xl:block xl:order-3 rounded-3xl bg-white border border-slate-200 shadow-sm overflow-hidden xl:sticky xl:top-4">
          <PanelTitle>🎨 Vzhľad</PanelTitle>
          <div className="p-4 max-h-[calc(var(--evh,100vh)-9rem)] overflow-y-auto">
            <LookPanel theme={doc.theme} onChange={setTheme} />
          </div>
        </div>

        {/* Náhľad — na širokej obrazovke v strede */}
        <div className="xl:order-2 lg:sticky lg:top-4 flex flex-col items-center gap-3">
          <div
            ref={previewRef}
            className="w-full max-w-[390px] h-[min(720px,calc(var(--evh,100vh)-13rem))] min-h-[480px] overflow-y-auto overscroll-contain rounded-[46px] border-[10px] border-slate-900 shadow-2xl bg-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <StoryView
              data={data}
              doc={doc}
              selectedId={selectedId}
              onSelect={select}
              fillParent
            />
          </div>
          <p className="text-xs text-slate-500 text-center">
            Kliknutím na blok ho upravíš
            <span className="hidden lg:inline">
              {" · "}
              <button
                type="button"
                onClick={() => setDesktop(true)}
                className="font-medium text-slate-700 underline underline-offset-2 hover:text-slate-900"
              >
                🖥 náhľad na počítači
              </button>
            </span>
          </p>
          {actions && <div className="w-full max-w-[390px]">{actions}</div>}
        </div>

        {desktop && (
          <DesktopPreview
            data={data}
            doc={doc}
            onClose={() => setDesktop(false)}
          />
        )}
      </div>
    </ThemeContext.Provider>
  );
}

/** Stránka tak, ako ju hostia uvidia na počítači — v okne prehliadača. */
function DesktopPreview({
  data,
  doc,
  onClose,
}: {
  data: CountdownData;
  doc: StoryDoc;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Náhľad na počítači"
      className="fixed inset-0 z-[100] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[1280px] h-full max-h-[860px] flex flex-col rounded-2xl overflow-hidden bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 h-11 shrink-0 bg-slate-100 border-b border-slate-200">
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="size-3 rounded-full bg-[#ff5f57]" />
            <span className="size-3 rounded-full bg-[#febc2e]" />
            <span className="size-3 rounded-full bg-[#28c840]" />
          </span>
          <span className="flex-1 min-w-0 truncate rounded-lg bg-white px-3 py-1 text-xs text-slate-500 text-center">
            Náhľad na počítači
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-8 px-3 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-200"
          >
            Zavrieť ✕
          </button>
        </div>
        <FitToScreen data={data} doc={doc} />
      </div>
    </div>
  );
}

/**
 * Celá stránka zmenšená tak, aby sa zmestila do okna bez posúvania:
 * skrytá kópia zmeria prirodzenú výšku obsahu, viditeľná sa podľa nej zmenší.
 */
function FitToScreen({ data, doc }: { data: CountdownData; doc: StoryDoc }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0, content: 0 });

  useEffect(() => {
    const box = boxRef.current;
    const measure = measureRef.current;
    if (!box || !measure) return;
    const update = () =>
      setSize({
        w: box.clientWidth,
        h: box.clientHeight,
        content: measure.offsetHeight,
      });
    const ro = new ResizeObserver(update);
    ro.observe(box);
    ro.observe(measure);
    update();
    return () => ro.disconnect();
  }, []);

  const scale = size.content > size.h && size.h > 0 ? size.h / size.content : 1;

  return (
    <div ref={boxRef} className="relative flex-1 min-h-0 overflow-hidden">
      <div
        ref={measureRef}
        aria-hidden="true"
        className="absolute left-0 top-0 invisible pointer-events-none"
        style={{ width: size.w || "100%" }}
      >
        <StoryView data={data} doc={doc} />
      </div>
      {size.w > 0 && (
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{
            width: size.w / scale,
            height: size.h / scale,
            transform: `scale(${scale})`,
          }}
        >
          <StoryView data={data} doc={doc} fillParent />
        </div>
      )}
    </div>
  );
}

function PanelTitle({ children }: { children: ReactNode }) {
  return (
    <p className="hidden xl:block px-4 py-3 border-b border-slate-100 bg-slate-50/60 text-sm font-semibold text-slate-800">
      {children}
    </p>
  );
}

/** Krátky popis bloku v zozname. */
function summary(b: StoryBlock, data: CountdownData): string {
  switch (b.type) {
    case "label":
    case "text":
    case "quote":
      return b.text || "—";
    case "names":
      return (
        [data.name1, data.name2]
          .filter(Boolean)
          .join(` ${data.joiner || "&"} `) || "zo základných údajov"
      );
    case "date":
      return data.date || "zo základných údajov";
    case "place":
      return data.place || "zo základných údajov";
    case "countdown":
      return b.units === "days" ? "iba dni" : "dni, hodiny, minúty";
    case "photo":
      return b.url ? "fotka nahraná" : "bez fotky";
    case "button":
    case "calendar":
      return b.label;
    default:
      return BLOCK_INFO[b.type].hint;
  }
}

/* ---------- nastavenia blokov ---------- */

function BlockSettings({
  block: b,
  onChange,
}: {
  block: StoryBlock;
  onChange: (patch: Partial<StoryBlock>) => void;
}) {
  const set = onChange as (patch: Record<string, unknown>) => void;
  const look =
    "look" in b ? (
      <LookControls
        look={b.look}
        onChange={(l) => set({ look: { ...b.look, ...l } })}
      />
    ) : null;

  switch (b.type) {
    case "label":
      return (
        <Stack>
          <TextInput
            value={b.text}
            onChange={(text) => set({ text })}
            max={80}
          />
          <Chips
            label="Rýchla voľba"
            value=""
            options={[
              "Save the Date",
              "Budeme sa brať",
              "Do svadby zostáva",
              "Rezervujte si dátum",
            ].map((x) => [x, x])}
            onChange={(text) => set({ text })}
          />
          {look}
        </Stack>
      );
    case "names":
      return (
        <Stack>
          <Hint>Mená sa berú zo základných údajov hore.</Hint>
          <Chips
            label="Rozloženie"
            value={b.layout}
            options={[
              ["inline", "V riadku"],
              ["stacked", "Pod sebou"],
            ]}
            onChange={(layout) => set({ layout })}
          />
          {look}
        </Stack>
      );
    case "date":
      return (
        <Stack>
          <Hint>Dátum sa berie zo základných údajov hore.</Hint>
          <Chips
            label="Podoba"
            value={b.format}
            options={[
              ["big", "Veľký deň"],
              ["long", "12. júna 2027"],
              ["dots", "12 · 06 · 2027"],
              ["numeric", "12. 6. 2027"],
            ]}
            onChange={(format) => set({ format })}
          />
          <div className="flex flex-wrap gap-1.5">
            <Toggle on={b.weekday} onClick={() => set({ weekday: !b.weekday })}>
              Deň v týždni
            </Toggle>
            {b.format !== "big" && (
              <Toggle on={b.time} onClick={() => set({ time: !b.time })}>
                Čas
              </Toggle>
            )}
          </div>
          {look}
        </Stack>
      );
    case "place":
      return (
        <Stack>
          <Hint>Miesto sa berie zo základných údajov hore.</Hint>
          <Toggle on={b.map} onClick={() => set({ map: !b.map })}>
            📍 Odkaz na mapu
          </Toggle>
          {look}
        </Stack>
      );
    case "countdown":
      return (
        <Stack>
          <Chips
            label="Štýl"
            value={b.style}
            options={[
              ["cards", "Kartičky"],
              ["minimal", "Jemný"],
              ["outline", "Krúžky"],
            ]}
            onChange={(style) => set({ style })}
          />
          <Chips
            label="Zobraziť"
            value={b.units}
            options={[
              ["full", "Dni, hodiny, minúty"],
              ["days", "Iba dni"],
            ]}
            onChange={(units) => set({ units })}
          />
          <Field label="Nápis nad (nepovinné)">
            <TextInput
              value={b.label}
              onChange={(label) => set({ label })}
              max={80}
              placeholder="napr. Do svadby zostáva"
            />
          </Field>
        </Stack>
      );
    case "photo":
      return <PhotoSettings block={b} set={set} />;
    case "monogram":
      return (
        <Stack>
          <Hint>Iniciály z mien v základných údajoch.</Hint>
          <Chips
            label="Rám"
            value={b.frame}
            options={[
              ["circle", "Kruh"],
              ["arch", "Oblúk"],
              ["none", "Bez rámu"],
            ]}
            onChange={(frame) => set({ frame })}
          />
          {look}
        </Stack>
      );
    case "text":
      return (
        <Stack>
          <TextArea
            value={b.text}
            onChange={(text) => set({ text })}
            max={1000}
          />
          {look}
        </Stack>
      );
    case "quote":
      return (
        <Stack>
          <TextArea
            value={b.text}
            onChange={(text) => set({ text })}
            max={400}
          />
          <Field label="Autor / zdroj">
            <TextInput
              value={b.author}
              onChange={(author) => set({ author })}
              max={80}
            />
          </Field>
          {look}
        </Stack>
      );
    case "divider":
      return (
        <Chips
          label="Ozdoba"
          value={b.style}
          options={[
            ["diamond", "◇ Kosoštvorec"],
            ["heart", "♡ Srdce"],
            ["leaf", "❦ Lístky"],
            ["stars", "✦ Hviezdičky"],
            ["dots", "••• Bodky"],
            ["line", "— Čiara"],
          ]}
          onChange={(style) => set({ style })}
        />
      );
    case "button":
      return (
        <Stack>
          <Field label="Text tlačidla">
            <TextInput
              value={b.label}
              onChange={(label) => set({ label })}
              max={60}
            />
          </Field>
          <Field label="Odkaz">
            <TextInput
              value={b.url}
              onChange={(url) => set({ url })}
              max={500}
              placeholder="https://…"
            />
          </Field>
          <Chips
            label="Vzhľad"
            value={b.variant}
            options={[
              ["solid", "Plné"],
              ["outline", "Obrys"],
            ]}
            onChange={(variant) => set({ variant })}
          />
        </Stack>
      );
    case "calendar":
      return (
        <Stack>
          <Field label="Text tlačidla">
            <TextInput
              value={b.label}
              onChange={(label) => set({ label })}
              max={60}
            />
          </Field>
          <Chips
            label="Vzhľad"
            value={b.variant}
            options={[
              ["solid", "Plné"],
              ["outline", "Obrys"],
            ]}
            onChange={(variant) => set({ variant })}
          />
          <Hint>
            Hosťom stiahne pozvánku do kalendára (Apple, Outlook, Google).
          </Hint>
        </Stack>
      );
    case "spacer":
      return (
        <Range
          label="Výška"
          min={0.25}
          max={6}
          step={0.25}
          value={b.size}
          onChange={(size) => set({ size })}
        />
      );
  }
}

function PhotoSettings({
  block: b,
  set,
}: {
  block: Extract<StoryBlock, { type: "photo" }>;
  set: (patch: Record<string, unknown>) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(false);
    try {
      const photo = await uploadCountdownPhoto(file);
      set({ url: photo.url });
    } catch {
      setError(true);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  return (
    <Stack>
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={busy}
        className="min-h-11 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-white text-sm text-slate-700 disabled:opacity-50"
      >
        {busy ? "Nahrávam…" : b.url ? "📷 Vymeniť fotku" : "📷 Nahrať fotku"}
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => upload(e.target.files?.[0])}
      />
      {error && (
        <p className="text-xs text-rose-600">
          Fotku sa nepodarilo nahrať. Skús JPG alebo PNG.
        </p>
      )}
      <Chips
        label="Tvar"
        value={b.shape}
        options={[
          ["arch", "Oblúk"],
          ["rounded", "Zaoblený"],
          ["rect", "Rovný"],
          ["circle", "Kruh"],
          ["polaroid", "Polaroid"],
        ]}
        onChange={(shape) => set({ shape })}
      />
      <Chips
        label="Šírka"
        value={b.width}
        options={[
          ["narrow", "Úzka"],
          ["wide", "Široká"],
          ["full", "Celá"],
        ]}
        onChange={(width) => set({ width })}
      />
      {b.shape !== "circle" && (
        <Chips
          label="Pomer strán"
          value={String(b.aspect)}
          options={[
            ["1.25", "Na výšku"],
            ["1", "Štvorec"],
            ["0.75", "Na šírku"],
          ]}
          onChange={(v) => set({ aspect: Number(v) })}
        />
      )}
      <Range
        label="Výrez (hore ↔ dole)"
        min={0}
        max={100}
        step={1}
        value={b.focusY}
        onChange={(focusY) => set({ focusY })}
      />
      <Field label="Popis (nepovinné)">
        <TextInput
          value={b.caption}
          onChange={(caption) => set({ caption })}
          max={120}
        />
      </Field>
    </Stack>
  );
}

const COLOR_ROLES: [TextLook["color"], string][] = [
  ["text", "Text"],
  ["accent", "Akcent"],
  ["muted", "Tlmená"],
  ["c1", "Farba 1"],
  ["c2", "Farba 2"],
  ["c3", "Farba 3"],
];

/** Výber farby textu — z farieb štýlu, aby sa pri zmene štýlu zmenila spolu s ním. */
function ColorRoles({
  value,
  onChange,
}: {
  value: TextLook["color"];
  onChange: (v: TextLook["color"]) => void;
}) {
  const theme = useContext(ThemeContext);
  return (
    <div>
      <span className="block text-xs text-slate-500 mb-1">Farba</span>
      <div className="flex flex-wrap gap-1.5">
        {COLOR_ROLES.map(([v, l]) => (
          <button
            key={v}
            type="button"
            onClick={() => onChange(v)}
            aria-pressed={value === v}
            className={`inline-flex items-center gap-1.5 min-h-9 pl-1.5 pr-3 rounded-full text-xs font-medium transition ${value === v ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700 hover:border-slate-400"}`}
          >
            <span
              className="size-5 rounded-full border border-black/10"
              style={{ background: theme ? roleColor(theme, v) : undefined }}
              aria-hidden="true"
            />
            {l}
          </button>
        ))}
      </div>
      <p className="mt-1 text-[11px] text-slate-400">
        Farby 1–3 nastavíš vo Vzhľade.
      </p>
    </div>
  );
}

function LookControls({
  look,
  onChange,
}: {
  look: TextLook;
  onChange: (l: Partial<TextLook>) => void;
}) {
  return (
    <div className="grid gap-3 rounded-xl bg-slate-50 p-3">
      <Chips
        label="Písmo"
        value={look.font}
        options={[
          ["heading", "Nadpisové"],
          ["body", "Textové"],
          ["script", "Ozdobné"],
        ]}
        onChange={(font) => onChange({ font })}
      />
      <Range
        label="Veľkosť"
        min={0.5}
        max={2.5}
        step={0.05}
        value={look.size}
        onChange={(size) => onChange({ size })}
      />
      <ColorRoles
        value={look.color}
        onChange={(color) => onChange({ color })}
      />
      <div className="flex gap-1.5">
        <Toggle
          on={look.upper}
          onClick={() => onChange({ upper: !look.upper })}
        >
          VEĽKÉ
        </Toggle>
        <Toggle
          on={look.italic}
          onClick={() => onChange({ italic: !look.italic })}
        >
          <i>Kurzíva</i>
        </Toggle>
      </div>
    </div>
  );
}

/* ---------- vzhľad stránky ---------- */

function LookPanel({
  theme: t,
  onChange,
}: {
  theme: StoryTheme;
  onChange: (patch: Partial<StoryTheme>) => void;
}) {
  return (
    <div className="grid gap-5">
      <section>
        <SectionTitle>Hotové štýly</SectionTitle>
        <div className="grid grid-cols-4 gap-2">
          {STORY_THEMES.map((p) => {
            const on =
              p.theme.bg === t.bg &&
              p.theme.accent === t.accent &&
              p.theme.heading === t.heading;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onChange(p.theme)}
                className={`rounded-xl overflow-hidden border-2 text-left transition ${on ? "border-slate-900" : "border-transparent hover:border-slate-300"}`}
              >
                <div
                  className="aspect-[4/5] grid place-items-center"
                  style={{
                    background: p.theme.bg2
                      ? `linear-gradient(170deg, ${p.theme.bg}, ${p.theme.bg2})`
                      : p.theme.bg,
                    color: p.theme.text,
                  }}
                >
                  <span
                    style={{
                      fontFamily: fontFamily(p.theme.script),
                      fontSize: 22,
                      color: p.theme.accent,
                      lineHeight: 1,
                    }}
                  >
                    Aa
                  </span>
                </div>
                <div className="px-1.5 py-1 text-[11px] text-slate-600 truncate">
                  {p.label}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="grid gap-3">
        <SectionTitle>Farby</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          <Color
            label="Pozadie"
            value={t.bg}
            onChange={(bg) => onChange({ bg })}
          />
          <div className="flex items-center gap-2">
            <Color
              label="Prechod"
              value={t.bg2 ?? t.bg}
              onChange={(bg2) => onChange({ bg2 })}
              dim={t.bg2 == null}
            />
            <button
              type="button"
              onClick={() => onChange({ bg2: t.bg2 == null ? t.bg : null })}
              className="text-xs text-slate-500 underline"
            >
              {t.bg2 == null ? "zapnúť" : "vypnúť"}
            </button>
          </div>
          <Color
            label="Text"
            value={t.text}
            onChange={(text) => onChange({ text })}
          />
          <Color
            label="Akcent"
            value={t.accent}
            onChange={(accent) => onChange({ accent })}
          />
        </div>
        <p className="text-xs text-slate-500 mt-1">Ďalšie farby pre texty</p>
        <div className="grid grid-cols-3 gap-2">
          {t.colors.map((c, i) => (
            <Color
              key={i}
              label={`Farba ${i + 1}`}
              value={c}
              onChange={(v) =>
                onChange({
                  colors: t.colors.map((x, j) =>
                    j === i ? v : x,
                  ) as StoryTheme["colors"],
                })
              }
            />
          ))}
        </div>
      </section>

      <section className="grid gap-3">
        <SectionTitle>Písma</SectionTitle>
        <FontSelect
          label="Nadpisové"
          value={t.heading}
          onChange={(heading) => onChange({ heading })}
        />
        <FontSelect
          label="Textové"
          value={t.body}
          onChange={(body) => onChange({ body })}
        />
        <FontSelect
          label="Ozdobné"
          value={t.script}
          onChange={(script) => onChange({ script })}
        />
      </section>

      <section className="grid gap-3">
        <SectionTitle>Rozloženie</SectionTitle>
        <Chips
          label="Zarovnanie"
          value={t.align}
          options={[
            ["center", "Na stred"],
            ["left", "Vľavo"],
          ]}
          onChange={(align) => onChange({ align })}
        />
        <Chips
          label="Rám"
          value={t.frame}
          options={[
            ["none", "Bez rámu"],
            ["line", "Linka"],
            ["double", "Dvojitý"],
            ["arch", "Oblúk"],
          ]}
          onChange={(frame) => onChange({ frame })}
        />
        <Toggle on={t.card} onClick={() => onChange({ card: !t.card })}>
          📄 Obsah na papieri (karta nad pozadím)
        </Toggle>
      </section>
    </div>
  );
}

/* ---------- drobné ovládacie prvky ---------- */

const inputCls =
  "w-full min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-slate-300";

function Stack({ children }: { children: ReactNode }) {
  return <div className="grid gap-3">{children}</div>;
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
      {children}
    </p>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return <p className="text-xs text-slate-500">{children}</p>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs text-slate-500 mb-1">{label}</span>
      {children}
    </label>
  );
}

function TextInput({
  value,
  onChange,
  max,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  max: number;
  placeholder?: string;
}) {
  return (
    <input
      className={inputCls}
      value={value}
      maxLength={max}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function TextArea({
  value,
  onChange,
  max,
}: {
  value: string;
  onChange: (v: string) => void;
  max: number;
}) {
  return (
    <textarea
      className={`${inputCls} py-2`}
      rows={4}
      value={value}
      maxLength={max}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function Chips<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | "";
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <div>
      <span className="block text-xs text-slate-500 mb-1">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map(([v, l]) => (
          <button
            key={v}
            type="button"
            onClick={() => onChange(v)}
            aria-pressed={value === v}
            className={`min-h-9 px-3 rounded-full text-xs font-medium transition ${value === v ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700 hover:border-slate-400"}`}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

function Toggle({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`min-h-9 px-3 rounded-full text-xs font-medium transition text-left ${on ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700 hover:border-slate-400"}`}
    >
      {children}
    </button>
  );
}

function Range({
  label,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex justify-between text-xs text-slate-500 mb-0.5">
        <span>{label}</span>
        <span className="tabular-nums">{Math.round(value * 100) / 100}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-slate-900"
      />
    </label>
  );
}

function Color({
  label,
  value,
  onChange,
  dim,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  dim?: boolean;
}) {
  return (
    <label className="flex items-center gap-2 text-xs text-slate-600">
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-9 w-11 rounded-lg border border-slate-200 cursor-pointer ${dim ? "opacity-30" : ""}`}
      />
      {label}
    </label>
  );
}

function FontSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="grid grid-cols-[90px_1fr] items-center gap-2">
      <span className="text-xs text-slate-500">{label}</span>
      <select
        className={inputCls}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ fontFamily: fontFamily(value) }}
      >
        {FONTS.map((f) => (
          <option key={f.id} value={f.id}>
            {f.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Mini({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="w-8 h-8 rounded-lg text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-25"
    >
      {children}
    </button>
  );
}
