"use client";

import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";

import type { CanvasDoc, CanvasLayer, CountdownLayer } from "../lib/canvas";
import { fontFamily, type CountdownData } from "../lib/designs";
import { CONTENT, unitLabel } from "../lib/i18n";
import { Deco } from "./decos";
import Ornaments from "./Ornaments";
import { computeParts, useNow, type Parts } from "./countdown-time";

/**
 * Voľný plagát 4:5 z vrstiev (vlastné Save the Date). Všetky rozmery sú
 * v % alebo `cqi`, takže vyzerá rovnako v náhľade aj na celú obrazovku.
 * V editore (`onLayerPointerDown`) sa vrstvy dajú chytiť a ťahať.
 */
export default function CanvasPoster({
  data,
  canvas,
  demo = false,
  className,
  rounded = true,
  selectedId,
  onLayerPointerDown,
}: {
  data: CountdownData;
  canvas: CanvasDoc;
  demo?: boolean;
  className?: string;
  rounded?: boolean;
  selectedId?: string | null;
  onLayerPointerDown?: (e: ReactPointerEvent<HTMLDivElement>, layer: CanvasLayer) => void;
}) {
  const now = useNow(!demo && Boolean(data.date));
  const { phase, parts } = demo ? { phase: "before" as const, parts: { d: 128, h: 9, m: 41, s: 27 } } : computeParts(data, now);

  const background = canvas.bg2 ? `linear-gradient(160deg, ${canvas.bg} 0%, ${canvas.bg2} 100%)` : canvas.bg;

  return (
    <div className={className} style={{ containerType: "inline-size" }}>
      <div
        style={{
          position: "relative",
          aspectRatio: "4 / 5",
          overflow: "hidden",
          background,
          borderRadius: rounded ? "3cqi" : 0,
          isolation: "isolate",
          touchAction: onLayerPointerDown ? "none" : undefined,
        }}
      >
        {canvas.layers.map((layer) => (
          <Layer
            key={layer.id}
            layer={layer}
            data={data}
            phase={phase}
            parts={parts}
            selected={selectedId === layer.id}
            onPointerDown={onLayerPointerDown}
          />
        ))}
      </div>
    </div>
  );
}

function Layer({
  layer,
  data,
  phase,
  parts,
  selected,
  onPointerDown,
}: {
  layer: CanvasLayer;
  data: CountdownData;
  phase: "before" | "today" | "after";
  parts: Parts | null;
  selected: boolean;
  onPointerDown?: (e: ReactPointerEvent<HTMLDivElement>, layer: CanvasLayer) => void;
}) {
  const grabbable = Boolean(onPointerDown) && !layer.locked;
  const box: CSSProperties = {
    position: "absolute",
    left: `${layer.x}%`,
    top: `${layer.y}%`,
    width: `${layer.w}%`,
    transform: `translate(-50%, -50%) rotate(${layer.rotate}deg)`,
    opacity: layer.opacity,
    cursor: grabbable ? "move" : undefined,
    pointerEvents: onPointerDown && layer.locked ? "none" : undefined,
    outline: selected ? "0.4cqi dashed rgba(217, 70, 239, 0.9)" : undefined,
    outlineOffset: "0.6cqi",
  };
  const handle = grabbable && onPointerDown ? (e: ReactPointerEvent<HTMLDivElement>) => onPointerDown(e, layer) : undefined;

  switch (layer.type) {
    case "text":
      return (
        <div
          onPointerDown={handle}
          data-layer-id={layer.id}
          style={{
            ...box,
            fontFamily: fontFamily(layer.font),
            fontSize: `${layer.size}cqi`,
            color: layer.color,
            fontWeight: layer.weight,
            fontStyle: layer.italic ? "italic" : "normal",
            textTransform: layer.uppercase ? "uppercase" : "none",
            letterSpacing: `${layer.spacing}em`,
            lineHeight: layer.lineHeight,
            textAlign: layer.align,
            whiteSpace: "pre-wrap",
            overflowWrap: "break-word",
          }}
        >
          {layer.text || " "}
        </div>
      );
    case "image":
      return (
        <div onPointerDown={handle} data-layer-id={layer.id} style={{ ...box, aspectRatio: `1 / ${layer.aspect}`, borderRadius: `${layer.radius}%`, overflow: "hidden" }}>
          {layer.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={layer.url} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `50% ${layer.focusY}%`, display: "block", pointerEvents: "none" }} />
          ) : (
            <div style={{ width: "100%", height: "100%", background: "rgba(0,0,0,0.08)", display: "grid", placeItems: "center", fontSize: "8cqi" }}>📷</div>
          )}
        </div>
      );
    case "shape": {
      const isLine = layer.shape === "line";
      const stroke = `${layer.stroke}cqi solid ${layer.color}`;
      return (
        <div
          onPointerDown={handle}
          data-layer-id={layer.id}
          style={{
            ...box,
            aspectRatio: isLine ? undefined : `1 / ${layer.aspect}`,
            height: isLine ? `${layer.stroke}cqi` : undefined,
            background: isLine || !layer.outline ? layer.color : "transparent",
            border: !isLine && layer.outline ? stroke : undefined,
            borderRadius: layer.shape === "ellipse" ? "50%" : isLine ? "999px" : `${layer.radius}cqi`,
            boxSizing: "border-box",
          }}
        />
      );
    }
    case "ornament":
      return (
        <div onPointerDown={handle} data-layer-id={layer.id} style={{ ...box, aspectRatio: "4 / 5", containerType: "inline-size", pointerEvents: grabbable ? "auto" : "none" }}>
          <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
            <Ornaments kind={layer.ornament} accent={layer.color} text={layer.color} bg2={layer.color} />
          </div>
        </div>
      );
    case "deco":
      return (
        <div onPointerDown={handle} data-layer-id={layer.id} style={box}>
          <Deco id={layer.deco} color={layer.color} stroke={layer.stroke} />
        </div>
      );
    case "countdown":
      return (
        <div onPointerDown={handle} data-layer-id={layer.id} style={{ ...box, fontFamily: fontFamily(layer.font), color: layer.color, textAlign: "center" }}>
          <CountdownText layer={layer} data={data} phase={phase} parts={parts} />
        </div>
      );
  }
}

function CountdownText({ layer, data, phase, parts }: { layer: CountdownLayer; data: CountdownData; phase: string; parts: Parts | null }) {
  const c = CONTENT[data.lang];
  if (phase === "today") return <div style={{ fontSize: `${layer.size}cqi` }}>{c.today}</div>;
  if (phase === "after") return <div style={{ fontSize: `${layer.size}cqi` }}>{c.married}</div>;
  const units: (keyof Parts)[] = layer.units === "days" ? ["d"] : ["d", "h", "m", "s"];
  return (
    <div style={{ display: "flex", justifyContent: "center", gap: `${layer.size * 0.5}cqi` }}>
      {units.map((u) => (
        <div key={u} style={{ minWidth: `${layer.size * 1.4}cqi` }}>
          <div style={{ fontSize: `${layer.size}cqi`, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
            {parts ? String(parts[u]).padStart(u === "d" ? 1 : 2, "0") : "–"}
          </div>
          <div style={{ fontSize: `${Math.max(1.6, layer.size * 0.28)}cqi`, letterSpacing: "0.15em", textTransform: "uppercase", opacity: 0.75, marginTop: "0.6cqi" }}>
            {unitLabel(data.lang, u, parts?.[u] ?? 5)}
          </div>
        </div>
      ))}
    </div>
  );
}
