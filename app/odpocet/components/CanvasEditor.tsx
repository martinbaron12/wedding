"use client";

import Picker from "@/app/components/Picker";
import { fontOptions } from "./font-options";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import {
  DECOS,
  decoInfo,
  LAYER_LABELS,
  MAX_LAYERS,
  newLayer,
  newLayerId,
  type CanvasDoc,
  type CanvasLayer,
  type DecoId,
  type LayerType,
} from "../lib/canvas";
import { ORNAMENTS, type CountdownData } from "../lib/designs";
import { NO_GUIDES, snapMove, type Box, type Guides } from "../lib/snap";
import CanvasPoster from "./CanvasPoster";
import { Deco } from "./decos";
import { uploadCountdownPhoto } from "./upload-image";

const ICONS: Record<LayerType, string> = { text: "🔤", image: "📷", shape: "▭", ornament: "🌿", deco: "〰️", countdown: "⏳" };

const ORNAMENT_LABELS: Record<string, string> = {
  leaves: "Listy",
  flowers: "Kvety",
  stars: "Hviezdy",
  hearts: "Srdiečka",
  confetti: "Konfety",
  rings: "Prstienky",
  sparkle: "Iskry",
  waves: "Vlny",
  petals: "Lupene",
  dots: "Bodky",
};

const SNAP = 1.5;

/**
 * Editor voľného plagátu: vrstvy (texty, fotky, tvary, ozdoby, odpočet)
 * sa ťahajú myšou / prstom po plagáte, vlastnosti sa ladia vpravo.
 */
export default function CanvasEditor({
  data,
  canvas,
  onChange,
  actions,
}: {
  data: CountdownData;
  canvas: CanvasDoc;
  onChange: (canvas: CanvasDoc) => void;
  actions?: ReactNode;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(canvas.layers.at(-1)?.id ?? null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guides, setGuides] = useState<Guides>(NO_GUIDES);
  const posterRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<string | null>(null);
  const canvasRef = useRef(canvas);
  useEffect(() => {
    canvasRef.current = canvas;
  }, [canvas]);

  const selected = canvas.layers.find((l) => l.id === selectedId) ?? null;
  const ink = canvas.layers.find((l) => l.type === "text")?.color ?? "#3a3226";

  const setLayers = (update: (layers: CanvasLayer[]) => CanvasLayer[]) => onChange({ ...canvasRef.current, layers: update(canvasRef.current.layers) });
  const updateLayer = (id: string, patch: Partial<CanvasLayer>) =>
    setLayers((layers) => layers.map((l) => (l.id === id ? ({ ...l, ...patch } as CanvasLayer) : l)));

  const [decoPicker, setDecoPicker] = useState(false);

  const addDeco = (deco: DecoId) => {
    if (canvas.layers.length >= MAX_LAYERS) return setError(`Najviac ${MAX_LAYERS} vrstiev.`);
    const info = decoInfo(deco);
    const layer = { ...newLayer("deco", ink), deco, w: info.group === "line" ? 60 : info.h > 200 ? 70 : 45 } as CanvasLayer;
    setLayers((layers) => [...layers, layer]);
    setSelectedId(layer.id);
  };

  const add = (type: LayerType) => {
    if (type === "deco") return setDecoPicker((v) => !v);
    if (canvas.layers.length >= MAX_LAYERS) return setError(`Najviac ${MAX_LAYERS} vrstiev.`);
    if (type === "image") {
      replaceRef.current = null;
      fileRef.current?.click();
      return;
    }
    const layer = newLayer(type, ink);
    setLayers((layers) => [...layers, layer]);
    setSelectedId(layer.id);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const photo = await uploadCountdownPhoto(file);
      const aspect = photo.height / photo.width;
      const target = replaceRef.current;
      if (target) {
        updateLayer(target, { url: photo.url, aspect } as Partial<CanvasLayer>);
      } else {
        const layer = { ...newLayer("image"), url: photo.url, aspect, w: 56 } as CanvasLayer;
        setLayers((layers) => [...layers, layer]);
        setSelectedId(layer.id);
      }
    } catch {
      setError("Fotku sa nepodarilo nahrať.");
    } finally {
      setUploading(false);
      replaceRef.current = null;
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const move = (id: string, dir: -1 | 1) =>
    setLayers((layers) => {
      const i = layers.findIndex((l) => l.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= layers.length) return layers;
      const next = [...layers];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  // Presúvanie vrstiev v zozname ťahaním za úchyt (zoznam je obrátený: hore = navrchu).
  const listRef = useRef<HTMLUListElement>(null);
  const [drag, setDrag] = useState<{ id: string; from: number; pos: number } | null>(null);
  const startRowDrag = (e: ReactPointerEvent<HTMLElement>, id: string, from: number) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    setSelectedId(id);
    let pos = from;
    setDrag({ id, from, pos });
    const onMove = (ev: PointerEvent) => {
      const rows = [...(listRef.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])];
      const next = rows.filter((r) => {
        const b = r.getBoundingClientRect();
        return b.top + b.height / 2 < ev.clientY;
      }).length;
      if (next !== pos) {
        pos = next;
        setDrag({ id, from, pos });
      }
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      setDrag(null);
      if (pos === from || pos === from + 1) return;
      setLayers((layers) => {
        const shown = [...layers].reverse();
        const [item] = shown.splice(from, 1);
        shown.splice(pos > from ? pos - 1 : pos, 0, item);
        return shown.reverse();
      });
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const duplicate = (id: string) => {
    const layer = canvas.layers.find((l) => l.id === id);
    if (!layer || canvas.layers.length >= MAX_LAYERS) return;
    const copy = { ...layer, id: newLayerId(), x: Math.min(95, layer.x + 3), y: Math.min(95, layer.y + 3) } as CanvasLayer;
    setLayers((layers) => {
      const i = layers.findIndex((l) => l.id === id);
      return [...layers.slice(0, i + 1), copy, ...layers.slice(i + 1)];
    });
    setSelectedId(copy.id);
  };

  const remove = (id: string) => {
    setLayers((layers) => layers.filter((l) => l.id !== id));
    setSelectedId(null);
  };

  // Ťahanie vrstvy po plagáte (s prichytením na stred).
  const onLayerPointerDown = (e: ReactPointerEvent<HTMLDivElement>, layer: CanvasLayer) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    // Všetky vrstvy pod kurzorom (zhora nadol). Vybraná vrstva má prednosť,
    // aj keď je pod inou — tak sa dá chytiť napr. text pod ozdobou.
    const hits = document
      .elementsFromPoint(e.clientX, e.clientY)
      .map((el) => (el as HTMLElement).dataset?.layerId)
      .filter((id, i, arr): id is string => Boolean(id) && arr.indexOf(id) === i);
    const current = canvasRef.current.layers;
    const pickedId = selectedId && hits.includes(selectedId) ? selectedId : layer.id;
    const picked = current.find((l) => l.id === pickedId) ?? layer;
    setSelectedId(picked.id);
    const rect = posterRef.current?.getBoundingClientRect();
    if (!rect) return;
    const start = { x: e.clientX, y: e.clientY, lx: picked.x, ly: picked.y };
    // Rozmery v % plagátu — ťahaná vrstva a ostatné (na prichytávanie).
    const toBox = (el: Element): Box => {
      const r = el.getBoundingClientRect();
      return { l: ((r.left - rect.left) / rect.width) * 100, r: ((r.right - rect.left) / rect.width) * 100, t: ((r.top - rect.top) / rect.height) * 100, b: ((r.bottom - rect.top) / rect.height) * 100 };
    };
    const layerEls = [...(posterRef.current?.querySelectorAll<HTMLElement>("[data-layer-id]") ?? [])];
    const own = layerEls.find((el) => el.dataset.layerId === picked.id);
    const ownBox = own ? toBox(own) : { l: 0, r: 0, t: 0, b: 0 };
    const hw = (ownBox.r - ownBox.l) / 2;
    const hh = (ownBox.b - ownBox.t) / 2;
    // Rám cez celý plagát nie je dobrý cieľ — prichytávanie k nemu by len rušilo.
    const others = layerEls
      .filter((el) => el.dataset.layerId !== picked.id)
      .map(toBox)
      .filter((b) => b.r - b.l < 96 || b.b - b.t < 96);
    let moved = false;
    const onMove = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 3) return;
      moved = true;
      const rawX = start.lx + ((ev.clientX - start.x) / rect.width) * 100;
      const rawY = start.ly + ((ev.clientY - start.y) / rect.height) * 100;
      // Alt vypne prichytávanie.
      const snapped = ev.altKey ? { x: rawX, y: rawY, guides: NO_GUIDES } : snapMove(rawX, rawY, hw, hh, others, SNAP);
      const { x, y } = snapped;
      setGuides(snapped.guides);
      updateLayer(picked.id, { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
    };
    const onUp = () => {
      setGuides(NO_GUIDES);
      // Opakované kliknutie (bez ťahania) na už vybranú vrstvu vyberie tú pod ňou.
      if (!moved && picked.id === selectedId && hits.length > 1) {
        const next = hits[(hits.indexOf(picked.id) + 1) % hits.length];
        setSelectedId(next);
      }
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  // Šípky posúvajú vybranú vrstvu (so Shiftom o 5 %), Delete ju zmaže.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!selectedId) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const step = e.shiftKey ? 5 : 0.5;
      const layer = canvasRef.current.layers.find((l) => l.id === selectedId);
      if (!layer) return;
      const delta: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (delta[e.key]) {
        e.preventDefault();
        const [dx, dy] = delta[e.key];
        updateLayer(selectedId, { x: layer.x + dx, y: layer.y + dy });
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        remove(selectedId);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)_320px] items-start">
      {/* Vrstvy */}
      <div className="min-w-0 rounded-3xl bg-white border border-slate-200 p-4 grid grid-cols-[minmax(0,1fr)] gap-3 lg:sticky lg:top-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Pridať</p>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(LAYER_LABELS) as LayerType[]).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => add(type)}
              disabled={uploading && type === "image"}
              className="min-w-0 min-h-12 px-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-slate-300 text-sm text-slate-700 truncate transition disabled:opacity-50 last:odd:col-span-2"
            >
              {ICONS[type]} {type === "image" && uploading ? "Nahrávam…" : LAYER_LABELS[type]}
              {type === "deco" && (decoPicker ? " ▴" : " ▾")}
            </button>
          ))}
        </div>
        {decoPicker && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2.5 grid gap-2">
            <DecoGrid color={ink} onPick={addDeco} />
            <button type="button" onClick={() => setDecoPicker(false)} className="text-xs text-slate-500 underline justify-self-center">
              Zavrieť
            </button>
          </div>
        )}
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        {error && <p className="text-xs text-rose-600">{error}</p>}

        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mt-2">Pozadie</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <ColorSwatch value={canvas.bg} onChange={(bg) => onChange({ ...canvas, bg })} label="Farba" />
          <ColorSwatch value={canvas.bg2 ?? canvas.bg} onChange={(bg2) => onChange({ ...canvas, bg2 })} label="Prechod" dim={canvas.bg2 == null} />
          <button type="button" onClick={() => onChange({ ...canvas, bg2: canvas.bg2 == null ? canvas.bg : null })} className="text-xs text-slate-500 underline whitespace-nowrap">
            {canvas.bg2 == null ? "+ prechod" : "bez prechodu"}
          </button>
        </div>

        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mt-2">Vrstvy (hore = navrchu)</p>
        <p className="-mt-2 text-xs text-slate-500">Poradie zmeníš potiahnutím za ⠿. Vybraná vrstva sa dá chytiť aj spod iných, 🔒 ju zamkne.</p>
        <ul ref={listRef} className="grid gap-2">
          {[...canvas.layers].reverse().map((l, d) => {
            const sel = l.id === selectedId;
            const dragging = drag?.id === l.id;
            const lineBefore = drag && drag.pos === d && drag.pos !== drag.from && drag.pos !== drag.from + 1;
            const lineAfter = drag && d === canvas.layers.length - 1 && drag.pos === canvas.layers.length && drag.from !== d;
            return (
              <li
                key={l.id}
                data-row
                onClick={() => setSelectedId(l.id)}
                className={`relative rounded-2xl border-2 cursor-pointer transition ${sel ? "bg-slate-900 border-slate-900 text-white shadow-lg shadow-slate-900/20" : "bg-white border-slate-200 text-slate-800 hover:border-slate-400"} ${dragging ? "opacity-40" : ""}`}
              >
                {lineBefore && <span aria-hidden="true" className="absolute -top-[7px] inset-x-1 h-1 rounded-full bg-fuchsia-500" />}
                {lineAfter && <span aria-hidden="true" className="absolute -bottom-[7px] inset-x-1 h-1 rounded-full bg-fuchsia-500" />}
                <div className="flex items-center gap-1 min-h-14 pr-1">
                  <span
                    onPointerDown={(e) => startRowDrag(e, l.id, d)}
                    onClick={(e) => e.stopPropagation()}
                    title="Potiahni a presuň vyššie alebo nižšie"
                    aria-hidden="true"
                    className={`self-stretch w-9 shrink-0 grid place-items-center text-xl cursor-grab active:cursor-grabbing touch-none select-none rounded-l-2xl ${sel ? "text-white/60 hover:text-white" : "text-slate-400 hover:text-slate-700"}`}
                  >
                    ⠿
                  </span>
                  <span className="size-9 shrink-0 grid place-items-center rounded-xl text-lg bg-slate-500/10">{ICONS[l.type]}</span>
                  <button type="button" onClick={() => setSelectedId(l.id)} className={`flex-1 min-w-0 text-left min-h-12 pl-1.5 text-base font-medium truncate ${l.locked ? "opacity-60" : ""}`}>
                    {l.type === "text" ? l.text.split("\n")[0] || "Text" : l.type === "deco" ? decoInfo(l.deco).label : LAYER_LABELS[l.type]}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateLayer(l.id, { locked: !l.locked });
                    }}
                    aria-pressed={Boolean(l.locked)}
                    aria-label={l.locked ? "Odomknúť vrstvu" : "Zamknúť vrstvu"}
                    title={l.locked ? "Zamknutá — v plagáte sa nedá chytiť. Klikni pre odomknutie." : "Zamknúť — v plagáte sa nebude dať chytiť"}
                    className={`size-10 shrink-0 grid place-items-center rounded-xl text-lg transition ${l.locked ? "opacity-100" : "opacity-30 hover:opacity-80"}`}
                  >
                    {l.locked ? "🔒" : "🔓"}
                  </button>
                </div>
                {sel && (
                  <div className="grid grid-cols-4 gap-1.5 px-2 pb-2">
                    <RowBtn label="Vyššie" onClick={() => move(l.id, 1)} icon="↑" />
                    <RowBtn label="Nižšie" onClick={() => move(l.id, -1)} icon="↓" />
                    <RowBtn label="Kópia" onClick={() => duplicate(l.id)} icon="⧉" />
                    <RowBtn label="Zmazať" onClick={() => remove(l.id)} icon="✕" danger />
                  </div>
                )}
              </li>
            );
          })}
          {!canvas.layers.length && <li className="text-sm text-slate-400">Plagát je prázdny — pridaj prvú vrstvu.</li>}
        </ul>
      </div>

      {/* Plagát */}
      <div className="lg:sticky lg:top-4">
        <p className="text-xs uppercase tracking-widest text-slate-500 mb-2 text-center">Ťahaj myšou (Alt = bez prichytávania) · ďalší klik vyberie vrstvu pod ňou</p>
        <div ref={posterRef} className="relative mx-auto w-full max-w-[520px] lg:max-w-[min(520px,calc((var(--evh,100vh)-16rem)*0.8))]" onPointerDown={(e) => e.target === e.currentTarget && setSelectedId(null)}>
          <CanvasPoster data={data} canvas={canvas} selectedId={selectedId} onLayerPointerDown={onLayerPointerDown} className="shadow-2xl rounded-2xl" />
          <GuideOverlay guides={guides} />
        </div>
        {actions && <div className="mx-auto mt-5 w-full max-w-[390px]">{actions}</div>}
      </div>

      {/* Vlastnosti */}
      <div className="rounded-3xl bg-white border border-slate-200 p-4 lg:sticky lg:top-4">
        {selected ? (
          <LayerProps
            layer={selected}
            onChange={(patch) => updateLayer(selected.id, patch)}
            onReplacePhoto={() => {
              replaceRef.current = selected.id;
              fileRef.current?.click();
            }}
          />
        ) : (
          <p className="text-sm text-slate-400">Klikni na vrstvu v plagáte alebo v zozname a uprav ju tu.</p>
        )}
      </div>
    </div>
  );
}

function LayerProps({
  layer,
  onChange,
  onReplacePhoto,
}: {
  layer: CanvasLayer;
  onChange: (patch: Partial<CanvasLayer>) => void;
  onReplacePhoto: () => void;
}) {
  const set = onChange as (patch: Record<string, unknown>) => void;
  return (
    <div className="grid gap-3 text-sm">
      <p className="font-medium text-slate-800">
        {ICONS[layer.type]} {LAYER_LABELS[layer.type]}
      </p>

      {layer.type === "text" && (
        <>
          <textarea value={layer.text} onChange={(e) => set({ text: e.target.value })} rows={3} maxLength={400} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
          <Row label="Písmo">
            <Picker
              value={layer.font}
              onChange={(v) => v && set({ font: v })}
              options={fontOptions()}
              searchPlaceholder="Hľadať písmo…"
              ariaLabel="Písmo"
              className={`${inputCls} w-full`}
            />
          </Row>
          <Range label="Veľkosť" min={1} max={30} step={0.1} value={layer.size} onChange={(size) => set({ size })} />
          <div className="grid grid-cols-2 gap-2">
            <ColorSwatch value={layer.color} onChange={(color) => set({ color })} label="Farba" />
            <Row label="Hrúbka">
              <Picker
                value={layer.weight}
                onChange={(v) => v !== null && set({ weight: v })}
                options={[300, 400, 500, 600, 700, 800].map((w) => ({ value: w, label: String(w), style: { fontWeight: w } }))}
                ariaLabel="Hrúbka"
                className={`${inputCls} w-full`}
              />
            </Row>
          </div>
          <div className="flex flex-wrap gap-1">
            {(["left", "center", "right"] as const).map((a) => (
              <Toggle key={a} on={layer.align === a} onClick={() => set({ align: a })}>
                {a === "left" ? "⇤" : a === "center" ? "↔" : "⇥"}
              </Toggle>
            ))}
            <Toggle on={layer.italic} onClick={() => set({ italic: !layer.italic })}>
              <i>I</i>
            </Toggle>
            <Toggle on={layer.uppercase} onClick={() => set({ uppercase: !layer.uppercase })}>
              AA
            </Toggle>
          </div>
          <Range label="Rozostup písmen" min={-0.1} max={1} step={0.01} value={layer.spacing} onChange={(spacing) => set({ spacing })} />
          <Range label="Výška riadku" min={0.7} max={2.5} step={0.05} value={layer.lineHeight} onChange={(lineHeight) => set({ lineHeight })} />
        </>
      )}

      {layer.type === "image" && (
        <>
          <button type="button" onClick={onReplacePhoto} className="min-h-10 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100">
            📷 {layer.url ? "Vymeniť fotku" : "Nahrať fotku"}
          </button>
          <Range label="Pomer strán (výška)" min={0.3} max={2.5} step={0.01} value={layer.aspect} onChange={(aspect) => set({ aspect })} />
          <Range label="Zaoblenie" min={0} max={50} step={1} value={layer.radius} onChange={(radius) => set({ radius })} />
          <Range label="Výrez (hore ↔ dole)" min={0} max={100} step={1} value={layer.focusY} onChange={(focusY) => set({ focusY })} />
        </>
      )}

      {layer.type === "shape" && (
        <>
          <div className="flex gap-1">
            {(["rect", "ellipse", "line"] as const).map((s) => (
              <Toggle key={s} on={layer.shape === s} onClick={() => set({ shape: s })}>
                {s === "rect" ? "▭ Obdĺžnik" : s === "ellipse" ? "◯ Elipsa" : "— Čiara"}
              </Toggle>
            ))}
          </div>
          <ColorSwatch value={layer.color} onChange={(color) => set({ color })} label="Farba" />
          {layer.shape !== "line" && (
            <>
              <Toggle on={layer.outline} onClick={() => set({ outline: !layer.outline })}>
                {layer.outline ? "Iba obrys" : "Vyplnený"}
              </Toggle>
              <Range label="Pomer strán (výška)" min={0.05} max={3} step={0.01} value={layer.aspect} onChange={(aspect) => set({ aspect })} />
              {layer.shape === "rect" && <Range label="Zaoblenie rohov" min={0} max={20} step={0.5} value={layer.radius} onChange={(radius) => set({ radius })} />}
            </>
          )}
          {(layer.outline || layer.shape === "line") && <Range label="Hrúbka čiary" min={0.1} max={4} step={0.05} value={layer.stroke} onChange={(stroke) => set({ stroke })} />}
        </>
      )}

      {layer.type === "deco" && (
        <>
          <DecoGrid color={layer.color} selected={layer.deco} onPick={(deco) => set({ deco })} />
          <ColorSwatch value={layer.color} onChange={(color) => set({ color })} label="Farba" />
          <Range label="Hrúbka čiary" min={0.2} max={5} step={0.05} value={layer.stroke} onChange={(stroke) => set({ stroke })} />
        </>
      )}

      {layer.type === "ornament" && (
        <>
          <Row label="Ozdoba">
            <Picker
              value={layer.ornament}
              onChange={(v) => v && set({ ornament: v })}
              options={ORNAMENTS.filter((o) => o !== "none").map((o) => ({ value: o, label: ORNAMENT_LABELS[o] ?? o }))}
              ariaLabel="Ozdoba"
              className={`${inputCls} w-full`}
            />
          </Row>
          <ColorSwatch value={layer.color} onChange={(color) => set({ color })} label="Farba" />
        </>
      )}

      {layer.type === "countdown" && (
        <>
          <div className="flex gap-1">
            <Toggle on={layer.units === "full"} onClick={() => set({ units: "full" })}>
              Dni, hodiny, minúty
            </Toggle>
            <Toggle on={layer.units === "days"} onClick={() => set({ units: "days" })}>
              Iba dni
            </Toggle>
          </div>
          <Row label="Písmo">
            <Picker
              value={layer.font}
              onChange={(v) => v && set({ font: v })}
              options={fontOptions()}
              searchPlaceholder="Hľadať písmo…"
              ariaLabel="Písmo"
              className={`${inputCls} w-full`}
            />
          </Row>
          <Range label="Veľkosť" min={2} max={20} step={0.1} value={layer.size} onChange={(size) => set({ size })} />
          <ColorSwatch value={layer.color} onChange={(color) => set({ color })} label="Farba" />
          <p className="text-xs text-slate-500">Počíta sa do dátumu svadby zo základných údajov.</p>
        </>
      )}

      <hr className="border-slate-100" />
      <Range label="Šírka" min={2} max={120} step={0.5} value={layer.w} onChange={(w) => set({ w })} />
      <div className="grid grid-cols-2 gap-2">
        <Range label="Vodorovne" min={-20} max={120} step={0.5} value={layer.x} onChange={(x) => set({ x })} />
        <Range label="Zvislo" min={-20} max={120} step={0.5} value={layer.y} onChange={(y) => set({ y })} />
      </div>
      <Range label="Otočenie" min={-180} max={180} step={1} value={layer.rotate} onChange={(rotate) => set({ rotate })} />
      <Range label="Priehľadnosť" min={0} max={1} step={0.01} value={layer.opacity} onChange={(opacity) => set({ opacity })} />
    </div>
  );
}

const inputCls = "w-full min-h-9 rounded-xl border border-slate-200 bg-white px-2 text-sm";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs text-slate-500 mb-1">{label}</span>
      {children}
    </label>
  );
}

function Range({ label, min, max, step, value, onChange }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="flex justify-between text-xs text-slate-500 mb-0.5">
        <span>{label}</span>
        <span className="tabular-nums">{Math.round(value * 100) / 100}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full" />
    </label>
  );
}

/** Vodiace čiary pri ťahaní: zarovnanie (ružové) a rovnaké medzery (modré). */
function GuideOverlay({ guides }: { guides: Guides }) {
  if (!guides.lines.length && !guides.gaps.length) return null;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
      {guides.lines.map((g, i) =>
        g.axis === "x" ? (
          <div key={`l${i}`} className={`absolute top-0 bottom-0 w-px ${g.center ? "bg-fuchsia-500" : "bg-fuchsia-400/80"}`} style={{ left: `${g.pos}%` }} />
        ) : (
          <div key={`l${i}`} className={`absolute left-0 right-0 h-px ${g.center ? "bg-fuchsia-500" : "bg-fuchsia-400/80"}`} style={{ top: `${g.pos}%` }} />
        ),
      )}
      {guides.gaps.flatMap((g, i) =>
        g.segs.map(([a, b], j) => {
          const len = Math.max(0, b - a);
          return g.axis === "y" ? (
            <div key={`g${i}-${j}`} className="absolute -translate-x-1/2 flex flex-col items-center justify-center border-y-2 border-sky-500" style={{ left: `${g.at}%`, top: `${a}%`, height: `${len}%`, width: 14 }}>
              <div className="absolute inset-y-0 w-px bg-sky-500" />
              <span className="relative rounded bg-sky-500 px-1 text-[10px] leading-4 text-white">=</span>
            </div>
          ) : (
            <div key={`g${i}-${j}`} className="absolute -translate-y-1/2 flex items-center justify-center border-x-2 border-sky-500" style={{ top: `${g.at}%`, left: `${a}%`, width: `${len}%`, height: 14 }}>
              <div className="absolute inset-x-0 h-px bg-sky-500" />
              <span className="relative rounded bg-sky-500 px-1 text-[10px] leading-4 text-white">=</span>
            </div>
          );
        }),
      )}
    </div>
  );
}

/** Tlačidlo akcie pod vybranou vrstvou. */
function RowBtn({ label, icon, onClick, danger = false }: { label: string; icon: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      title={label}
      className={`min-h-12 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${danger ? "bg-rose-500/20 text-rose-200 hover:bg-rose-500/35" : "bg-white/10 text-white hover:bg-white/20"}`}
    >
      <span className="text-base leading-none">{icon}</span>
      {label}
    </button>
  );
}

/** Výber ozdobnej linky alebo tvaru (náhľady). */
function DecoGrid({ color, selected, onPick }: { color: string; selected?: DecoId; onPick: (id: DecoId) => void }) {
  return (
    <div className="grid gap-2">
      {(
        [
          ["line", "Linky"],
          ["shape", "Tvary a rámy"],
        ] as const
      ).map(([group, title]) => (
        <div key={group}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">{title}</p>
          <div className={`grid gap-1.5 ${group === "line" ? "grid-cols-3" : "grid-cols-4"}`}>
            {DECOS.filter((d) => d.group === group).map((d) => (
              <button
                key={d.id}
                type="button"
                title={d.label}
                aria-label={d.label}
                aria-pressed={selected === d.id}
                onClick={() => onPick(d.id)}
                className={`grid place-items-center rounded-lg border bg-white transition ${group === "line" ? "h-10 px-2" : "aspect-square p-2"} ${selected === d.id ? "border-slate-900 ring-1 ring-slate-900" : "border-slate-200 hover:border-slate-400"}`}
              >
                <span className={group === "line" ? "w-full" : "w-full max-h-full flex items-center"}>
                  <Deco id={d.id} color={color} stroke={group === "line" ? 1.4 : 2.4} />
                </span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function ColorSwatch({ value, onChange, label, dim }: { value: string; onChange: (v: string) => void; label: string; dim?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-xs text-slate-500">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className={`h-9 w-11 rounded-lg border border-slate-200 cursor-pointer ${dim ? "opacity-30" : ""}`} aria-label={label} />
      {label}
    </label>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={`min-h-9 px-3 rounded-xl text-xs font-medium ${on ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
      {children}
    </button>
  );
}

