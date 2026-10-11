"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  saveSeatingRoom,
  updateSeatingTableMap,
  updateSeatingTableSize,
} from "@/app/actions/seating";
import type { SeatingTable } from "@/db/schema";

import { getAutoTableFootprintCm, getTableFootprintCm } from "../seatGeometry";

/**
 * Mapa sály — pôdorys miestnosti + miniatúry stolov (iba tvar a názov).
 *
 * Všetko je v SVG, ktorého jednotka = 1 cm. Zoom / posun robíme zmenou
 * `viewBox`, takže súradnice stolov a rohov ostávajú v reálnych cm.
 *
 * Dva režimy:
 *  - „Stoly"      – ťahanie stola presúva, úchyt nad vybraným stolom
 *                   otáča (Shift = po 15°). Šípky posúvajú, Q / E otáčajú.
 *                   V paneli sa dajú zadať presné rozmery stola v cm.
 *  - „Miestnosť"  – ťahanie rohov (prichytávanie na 10 cm), „+" na stene
 *                   pridá roh, dvojklik na roh ho zmaže. Predvoľby
 *                   (obdĺžnik, tvar L) nahradia celý pôdorys.
 *
 * Ukladá sa automaticky po pustení (optimisticky, rollback pri chybe).
 */

type Pt = [number, number];
type Placement = { x: number; y: number; rotation: number };
type View = { x: number; y: number; w: number; h: number };

type Drag =
  | { kind: "table"; id: number; dx: number; dy: number; moved: boolean }
  | { kind: "rotate"; id: number }
  | { kind: "vertex"; index: number; moved: boolean }
  | { kind: "pan"; clientX: number; clientY: number; view: View };

const GRID_SNAP_CM = 10;
const ROTATE_SNAP_DEG = 15;
const VIEW_MARGIN_CM = 150;

export default function RoomMap({
  tables: initialTables,
  initialRoom,
}: {
  tables: SeatingTable[];
  initialRoom: Pt[];
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  /** Lokálna kópia stolov — kvôli optimistickej zmene rozmerov. */
  const [tables, setTables] = useState<SeatingTable[]>(initialTables);
  const [mode, setMode] = useState<"tables" | "room">("tables");
  const [room, setRoom] = useState<Pt[]>(initialRoom);
  const [placements, setPlacements] = useState<Map<number, Placement>>(() =>
    initialPlacements(initialTables, initialRoom),
  );
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [view, setView] = useState<View>(() => fitView(initialRoom));
  const [saveError, setSaveError] = useState<string | null>(null);
  /** Veľkosť SVG na obrazovke (px) — pre prepočet px ↔ cm. */
  const [svgSize, setSvgSize] = useState({ w: 1, h: 1 });
  const drag = useRef<Drag | null>(null);
  /** Stav pred začatím ťahania — pre rollback, ak uloženie zlyhá. */
  const before = useRef<{
    placements: Map<number, Placement>;
    room: Pt[];
  } | null>(null);

  const footprints = useMemo(
    () => new Map(tables.map((t) => [t.id, getTableFootprintCm(t)])),
    [tables],
  );
  const unplacedCount = tables.filter((t) => t.mapX == null || t.mapY == null).length;

  // ---------------------------------------------------------------- utils

  /** Klient (px) → súradnice mapy (cm). */
  const toCm = useCallback((clientX: number, clientY: number): Pt => {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return [0, 0];
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return [p.x, p.y];
  }, []);

  /**
   * Koľko cm je 1 px obrazovky pri aktuálnom zoome. Čiary, úchyty
   * a popisy násobíme týmto číslom, aby mali stálu veľkosť na obrazovke.
   * preserveAspectRatio="xMidYMid meet" → rozhoduje prísnejšia os.
   */
  const k = Math.max(view.w / svgSize.w, view.h / svgSize.h);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSvgSize({ w: width, h: height });
    });
    ro.observe(svg);
    return () => ro.disconnect();
  }, []);

  // ------------------------------------------------------------- persist

  function persistTable(id: number, p: Placement, rollback: Map<number, Placement>) {
    setSaveError(null);
    updateSeatingTableMap(id, {
      mapX: p.x,
      mapY: p.y,
      mapRotation: p.rotation,
    }).catch((err) => {
      console.error("Table map save failed", err);
      setPlacements(rollback);
      setSaveError("Pozíciu stola sa nepodarilo uložiť.");
    });
  }

  function persistRoom(points: Pt[], rollback: Pt[]) {
    setSaveError(null);
    saveSeatingRoom(points).catch((err) => {
      console.error("Room save failed", err);
      setRoom(rollback);
      setSaveError(err instanceof Error ? err.message : "Miestnosť sa nepodarilo uložiť.");
    });
  }

  function updatePlacement(id: number, patch: Partial<Placement>) {
    setPlacements((prev) => {
      const cur = prev.get(id);
      if (!cur) return prev;
      const next = new Map(prev);
      next.set(id, { ...cur, ...patch });
      return next;
    });
  }

  /** Zmena stola mimo ťahania (tlačidlá, klávesy) — hneď uloží. */
  function commitPlacement(id: number, patch: Partial<Placement>) {
    const cur = placements.get(id);
    if (!cur) return;
    const next = {
      ...cur,
      ...patch,
      rotation: normDeg(patch.rotation ?? cur.rotation),
    };
    const rollback = placements;
    updatePlacement(id, next);
    persistTable(id, next, rollback);
  }

  /** Ručné rozmery stola (cm, NULL = podľa počtu miest) — hneď uloží. */
  function commitSize(id: number, size: Pick<SeatingTable, "mapWidth" | "mapHeight">) {
    const rollback = tables;
    setTables((prev) => prev.map((t) => (t.id === id ? { ...t, ...size } : t)));
    setSaveError(null);
    updateSeatingTableSize(id, size).catch((err) => {
      console.error("Table size save failed", err);
      setTables(rollback);
      setSaveError("Rozmery stola sa nepodarilo uložiť.");
    });
  }

  function commitRoom(points: Pt[]) {
    const rollback = room;
    setRoom(points);
    persistRoom(points, rollback);
  }

  // ------------------------------------------------------------- pointer

  function startDrag(e: React.PointerEvent, d: Drag) {
    e.stopPropagation();
    svgRef.current?.setPointerCapture(e.pointerId);
    drag.current = d;
    before.current = { placements, room };
  }

  function onTablePointerDown(e: React.PointerEvent, id: number) {
    if (mode !== "tables" || e.button !== 0) return;
    const p = placements.get(id);
    if (!p) return;
    setSelectedId(id);
    const [x, y] = toCm(e.clientX, e.clientY);
    startDrag(e, { kind: "table", id, dx: p.x - x, dy: p.y - y, moved: false });
  }

  function onRotatePointerDown(e: React.PointerEvent, id: number) {
    if (e.button !== 0) return;
    startDrag(e, { kind: "rotate", id });
  }

  function onVertexPointerDown(e: React.PointerEvent, index: number) {
    if (e.button !== 0) return;
    startDrag(e, { kind: "vertex", index, moved: false });
  }

  function onBackgroundPointerDown(e: React.PointerEvent) {
    if (e.button !== 0) return;
    setSelectedId(null);
    startDrag(e, { kind: "pan", clientX: e.clientX, clientY: e.clientY, view });
  }

  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;

    if (d.kind === "pan") {
      setView({
        ...d.view,
        x: d.view.x - (e.clientX - d.clientX) * k,
        y: d.view.y - (e.clientY - d.clientY) * k,
      });
      return;
    }

    const [x, y] = toCm(e.clientX, e.clientY);

    if (d.kind === "table") {
      d.moved = true;
      updatePlacement(d.id, {
        x: Math.round(x + d.dx),
        y: Math.round(y + d.dy),
      });
    } else if (d.kind === "rotate") {
      const p = placements.get(d.id);
      if (!p) return;
      // Úchyt je „nad" stolom (−Y), preto +90°.
      let deg = (Math.atan2(y - p.y, x - p.x) * 180) / Math.PI + 90;
      deg = e.shiftKey ? Math.round(deg / ROTATE_SNAP_DEG) * ROTATE_SNAP_DEG : Math.round(deg);
      updatePlacement(d.id, { rotation: normDeg(deg) });
    } else if (d.kind === "vertex") {
      d.moved = true;
      const snapped: Pt = [snap(x), snap(y)];
      setRoom((r) => r.map((pt, i) => (i === d.index ? snapped : pt)));
    }
  }

  function onPointerUp() {
    const d = drag.current;
    const prev = before.current;
    drag.current = null;
    before.current = null;
    if (!d || !prev) return;

    if (d.kind === "table" && d.moved) {
      const p = placements.get(d.id);
      if (p) persistTable(d.id, p, prev.placements);
    } else if (d.kind === "rotate") {
      const p = placements.get(d.id);
      if (p) persistTable(d.id, p, prev.placements);
    } else if (d.kind === "vertex" && d.moved) {
      persistRoom(room, prev.room);
    }
  }

  // Zoom kolieskom okolo kurzora. React `onWheel` je pasívny (nedá sa
  // preventDefault), preto natívny listener.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const factor = Math.exp(e.deltaY * 0.0015);
      const [cx, cy] = toCm(e.clientX, e.clientY);
      setView((v) => zoomView(v, factor, cx, cy));
    }
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [toCm]);

  // Klávesy pre vybraný stôl: šípky = posun (Shift 50 cm), Q / E = otočenie.
  useEffect(() => {
    if (mode !== "tables" || selectedId == null) return;
    const id = selectedId;
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      const p = placements.get(id);
      if (!p) return;
      const step = e.shiftKey ? 50 : 10;
      const moves: Record<string, Partial<Placement>> = {
        ArrowLeft: { x: p.x - step },
        ArrowRight: { x: p.x + step },
        ArrowUp: { y: p.y - step },
        ArrowDown: { y: p.y + step },
      };
      // Okrúhly stôl otáčať nemá zmysel.
      if (tables.find((t) => t.id === id)?.shape === "rectangle") {
        moves.q = { rotation: p.rotation - (e.shiftKey ? 1 : ROTATE_SNAP_DEG) };
        moves.e = { rotation: p.rotation + (e.shiftKey ? 1 : ROTATE_SNAP_DEG) };
      }
      const patch = moves[e.key] ?? moves[e.key.toLowerCase()];
      if (!patch) return;
      e.preventDefault();
      commitPlacement(id, patch);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ---------------------------------------------------------------- room

  function insertVertexAfter(index: number) {
    const a = room[index];
    const b = room[(index + 1) % room.length];
    const mid: Pt = [snap((a[0] + b[0]) / 2), snap((a[1] + b[1]) / 2)];
    commitRoom([...room.slice(0, index + 1), mid, ...room.slice(index + 1)]);
  }

  function removeVertex(index: number) {
    if (room.length <= 3) return;
    commitRoom(room.filter((_, i) => i !== index));
  }

  // -------------------------------------------------------------- render

  const selected = selectedId != null ? tables.find((t) => t.id === selectedId) : null;
  const selectedPlacement = selectedId != null ? placements.get(selectedId) : undefined;
  const bbox = boundsOf(room);

  return (
    <div className="flex flex-col lg:flex-row gap-4">
      <div className="flex-1 min-w-0">
        <div className="mb-3 flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-full bg-white border border-brand-100 p-0.5 shadow-sm shadow-brand-500/10">
            {(
              [
                ["tables", "Stoly"],
                ["room", "Miestnosť"],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setSelectedId(null);
                }}
                className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  mode === m ? "bg-brand-600 text-white" : "text-slate-600 hover:text-brand-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 ml-auto">
            <IconButton label="Oddialiť" onClick={() => setView((v) => zoomView(v, 1.25))}>
              −
            </IconButton>
            <IconButton label="Priblížiť" onClick={() => setView((v) => zoomView(v, 0.8))}>
              ＋
            </IconButton>
            <button
              type="button"
              onClick={() => setView(fitView(room))}
              className="px-3 py-1.5 rounded-full bg-white border border-brand-100 text-sm text-slate-600 shadow-sm shadow-brand-500/10 hover:bg-brand-50 hover:text-brand-700"
            >
              Prispôsobiť
            </button>
          </div>
        </div>

        {saveError && (
          <p className="mb-3 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {saveError}
          </p>
        )}

        <div className="rounded-3xl border-2 border-brand-100 bg-slate-100 overflow-hidden shadow-sm shadow-brand-500/10">
          <svg
            ref={svgRef}
            viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
            preserveAspectRatio="xMidYMid meet"
            className="block w-full h-[70vh] min-h-[420px] touch-none select-none cursor-grab active:cursor-grabbing"
            onPointerDown={onBackgroundPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            role="application"
            aria-label="Mapa sály"
          >
            <defs>
              <pattern id="grid-minor" width="50" height="50" patternUnits="userSpaceOnUse">
                <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#e2e8f0" strokeWidth={k} />
              </pattern>
              <pattern id="grid-major" width="100" height="100" patternUnits="userSpaceOnUse">
                <rect width="100" height="100" fill="url(#grid-minor)" />
                <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#cbd5e1" strokeWidth={k} />
              </pattern>
              <clipPath id="room-clip">
                <polygon points={room.map((p) => p.join(",")).join(" ")} />
              </clipPath>
            </defs>

            {/* Miestnosť: biela podlaha s mriežkou po metroch */}
            <polygon
              points={room.map((p) => p.join(",")).join(" ")}
              fill="#ffffff"
              stroke="#334155"
              strokeWidth={4 * k}
              strokeLinejoin="round"
            />
            <rect
              x={bbox.minX}
              y={bbox.minY}
              width={bbox.maxX - bbox.minX}
              height={bbox.maxY - bbox.minY}
              fill="url(#grid-major)"
              clipPath="url(#room-clip)"
              pointerEvents="none"
            />

            {/* Stoly */}
            <g
              opacity={mode === "room" ? 0.45 : 1}
              pointerEvents={mode === "room" ? "none" : undefined}
            >
              {tables.map((t) => {
                const p = placements.get(t.id);
                const fp = footprints.get(t.id);
                if (!p || !fp) return null;
                const isSel = t.id === selectedId;
                return (
                  <g
                    key={t.id}
                    transform={`translate(${p.x} ${p.y}) rotate(${p.rotation})`}
                    onPointerDown={(e) => onTablePointerDown(e, t.id)}
                    className="cursor-move"
                  >
                    {t.shape === "rectangle" ? (
                      <rect
                        x={-fp.width / 2}
                        y={-fp.height / 2}
                        width={fp.width}
                        height={fp.height}
                        rx={6}
                        fill="#fef3c7"
                        stroke={isSel ? "var(--color-brand-600)" : "#d97706"}
                        strokeWidth={(isSel ? 3 : 2) * k}
                      />
                    ) : (
                      <circle
                        r={fp.width / 2}
                        fill="#fef3c7"
                        stroke={isSel ? "var(--color-brand-600)" : "#d97706"}
                        strokeWidth={(isSel ? 3 : 2) * k}
                      />
                    )}
                    {/* Obdĺžnik: názov sa otáča so stolom (nad 90° prevrátený o 180°,
                        aby nebol hore nohami). Kruh: názov ostáva vodorovne. */}
                    <text
                      transform={
                        t.shape === "rectangle"
                          ? p.rotation > 90 && p.rotation <= 270
                            ? "rotate(180)"
                            : undefined
                          : `rotate(${-p.rotation})`
                      }
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={13 * k}
                      className="fill-amber-900 font-serif"
                      pointerEvents="none"
                    >
                      {t.name}
                    </text>

                    {isSel && t.shape === "rectangle" && (
                      <g>
                        <line
                          x1={0}
                          y1={-fp.height / 2}
                          x2={0}
                          y2={-fp.height / 2 - 30 * k}
                          stroke="var(--color-brand-600)"
                          strokeWidth={1.5 * k}
                        />
                        <circle
                          cy={-fp.height / 2 - 30 * k}
                          r={8 * k}
                          fill="#ffffff"
                          stroke="var(--color-brand-600)"
                          strokeWidth={2 * k}
                          className="cursor-alias"
                          onPointerDown={(e) => onRotatePointerDown(e, t.id)}
                        >
                          <title>Otočiť (Shift = po 15°)</title>
                        </circle>
                      </g>
                    )}
                  </g>
                );
              })}
            </g>

            {/* Editácia miestnosti: rozmery stien, „+" na stenách, rohy */}
            {mode === "room" &&
              room.map((a, i) => {
                const b = room[(i + 1) % room.length];
                const mx = (a[0] + b[0]) / 2;
                const my = (a[1] + b[1]) / 2;
                const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
                return (
                  <g key={`edge-${i}`}>
                    <text
                      x={mx}
                      y={my - 14 * k}
                      textAnchor="middle"
                      fontSize={12 * k}
                      className="fill-slate-600"
                      pointerEvents="none"
                    >
                      {(len / 100).toFixed(2)} m
                    </text>
                    <g
                      className="cursor-copy"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        insertVertexAfter(i);
                      }}
                    >
                      <circle
                        cx={mx}
                        cy={my}
                        r={7 * k}
                        fill="var(--color-brand-50)"
                        stroke="var(--color-brand-500)"
                        strokeWidth={1.5 * k}
                      />
                      <text
                        x={mx}
                        y={my}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={11 * k}
                        className="fill-brand-600"
                        pointerEvents="none"
                      >
                        +
                      </text>
                      <title>Pridať roh</title>
                    </g>
                  </g>
                );
              })}
            {mode === "room" &&
              room.map((p, i) => (
                <circle
                  key={`v-${i}`}
                  cx={p[0]}
                  cy={p[1]}
                  r={9 * k}
                  fill="var(--color-brand-600)"
                  stroke="#ffffff"
                  strokeWidth={2.5 * k}
                  className="cursor-move"
                  onPointerDown={(e) => onVertexPointerDown(e, i)}
                  onDoubleClick={() => removeVertex(i)}
                >
                  <title>Ťahaj = presun rohu · dvojklik = zmazať</title>
                </circle>
              ))}
          </svg>
        </div>

        <p className="mt-2 text-xs text-slate-500">
          {mode === "tables"
            ? "Ťahaj stôl = presun · modrý úchyt = otočenie obdĺžnikového stola (Shift po 15°) · šípky posúvajú, Q / E otáčajú · ťahanie pozadia posúva mapu, koliesko zoomuje."
            : "Ťahaj modré rohy (prichytávajú sa na 10 cm) · „+“ na stene pridá roh · dvojklik na roh ho zmaže."}
        </p>
      </div>

      <aside className="lg:w-72 shrink-0 space-y-4">
        {mode === "tables" ? (
          <TablePanel
            table={selected ?? null}
            placement={selectedPlacement}
            unplacedCount={unplacedCount}
            onChange={(patch) => selectedId != null && commitPlacement(selectedId, patch)}
            onSizeChange={(size) => selectedId != null && commitSize(selectedId, size)}
          />
        ) : (
          <RoomPanel room={room} onApply={commitRoom} />
        )}
      </aside>
    </div>
  );
}

// ------------------------------------------------------------------ panels

function TablePanel({
  table,
  placement,
  unplacedCount,
  onChange,
  onSizeChange,
}: {
  table: SeatingTable | null;
  placement: Placement | undefined;
  unplacedCount: number;
  onChange: (patch: Partial<Placement>) => void;
  onSizeChange: (size: Pick<SeatingTable, "mapWidth" | "mapHeight">) => void;
}) {
  return (
    <div className="rounded-3xl bg-white border border-brand-100 p-4 shadow-sm shadow-brand-500/10">
      {unplacedCount > 0 && (
        <p className="mb-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2">
          {unplacedCount === 1
            ? "1 stôl ešte nebol umiestnený"
            : `${unplacedCount} stolov ešte nebolo umiestnených`}{" "}
          — dočasne sú poukladané v rade. Po presunutí sa pozícia uloží.
        </p>
      )}
      {!table || !placement ? (
        <p className="text-sm text-slate-500">Klikni na stôl, aby si ho mohol presne nastaviť.</p>
      ) : (
        <div className="space-y-3">
          <h3 className="font-serif text-lg text-brand-900">{table.name}</h3>
          <div className="grid grid-cols-2 gap-2">
            <NumberField
              label="X (m)"
              value={placement.x / 100}
              step={0.1}
              onCommit={(v) => onChange({ x: Math.round(v * 100) })}
            />
            <NumberField
              label="Y (m)"
              value={placement.y / 100}
              step={0.1}
              onCommit={(v) => onChange({ y: Math.round(v * 100) })}
            />
          </div>
          {table.shape === "rectangle" && (
            <>
              <NumberField
                label="Otočenie (°)"
                value={placement.rotation}
                step={1}
                onCommit={(v) => onChange({ rotation: v })}
              />
              <div className="flex gap-1.5 flex-wrap">
                {[
                  ["↺ 15°", -15],
                  ["↻ 15°", 15],
                  ["↻ 90°", 90],
                ].map(([label, delta]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => onChange({ rotation: placement.rotation + Number(delta) })}
                    className="px-2.5 py-1 rounded-full bg-brand-50 border border-brand-100 text-xs text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onChange({ rotation: 0 })}
                  className="px-2.5 py-1 rounded-full bg-brand-50 border border-brand-100 text-xs text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                >
                  0°
                </button>
              </div>
            </>
          )}
          <TableSizeFields table={table} onChange={onSizeChange} />
        </div>
      )}
    </div>
  );
}

/**
 * Presné rozmery stola v cm. Prázdne / „Podľa miest" = automatický
 * rozmer odvodený z počtu miest (zobrazený ako nápoveda).
 */
function TableSizeFields({
  table,
  onChange,
}: {
  table: SeatingTable;
  onChange: (size: Pick<SeatingTable, "mapWidth" | "mapHeight">) => void;
}) {
  const fp = getTableFootprintCm(table);
  const auto = getAutoTableFootprintCm(table);
  const isRect = table.shape === "rectangle";
  const isCustom = table.mapWidth != null || (isRect && table.mapHeight != null);
  const size = (v: number) => Math.round(Math.max(20, v));

  return (
    <div className="pt-3 border-t border-brand-100 space-y-2">
      <p className="text-xs font-medium text-slate-600">Rozmery stola</p>
      {isRect ? (
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label="Dĺžka (cm)"
            value={fp.width}
            step={10}
            onCommit={(v) => onChange({ mapWidth: size(v), mapHeight: table.mapHeight })}
          />
          <NumberField
            label="Šírka (cm)"
            value={fp.height}
            step={10}
            onCommit={(v) => onChange({ mapWidth: table.mapWidth, mapHeight: size(v) })}
          />
        </div>
      ) : (
        <NumberField
          label="Priemer (cm)"
          value={fp.width}
          step={10}
          onCommit={(v) => onChange({ mapWidth: size(v), mapHeight: null })}
        />
      )}
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-slate-500">
          {isCustom ? "Podľa miest by mal" : "Automaticky podľa miest:"}{" "}
          {isRect ? `${auto.width} × ${auto.height}` : `⌀ ${auto.width}`} cm
        </p>
        {isCustom && (
          <button
            type="button"
            onClick={() => onChange({ mapWidth: null, mapHeight: null })}
            className="shrink-0 px-2.5 py-1 rounded-full bg-brand-50 border border-brand-100 text-xs text-slate-700 hover:bg-brand-50 hover:text-brand-700"
          >
            Podľa miest
          </button>
        )}
      </div>
    </div>
  );
}

function RoomPanel({ room, onApply }: { room: Pt[]; onApply: (points: Pt[]) => void }) {
  const b = boundsOf(room);
  const [w, setW] = useState(round1((b.maxX - b.minX) / 100));
  const [h, setH] = useState(round1((b.maxY - b.minY) / 100));
  const [cutW, setCutW] = useState(round1(w / 2));
  const [cutH, setCutH] = useState(round1(h / 2));

  function apply(points: Pt[]) {
    if (!window.confirm("Nahradiť aktuálny tvar miestnosti?")) return;
    onApply(points);
  }

  const W = Math.round(w * 100);
  const H = Math.round(h * 100);
  const CW = Math.round(Math.min(cutW, w - 0.1) * 100);
  const CH = Math.round(Math.min(cutH, h - 0.1) * 100);

  return (
    <div className="rounded-3xl bg-white border border-brand-100 p-4 shadow-sm shadow-brand-500/10 space-y-4">
      <div>
        <h3 className="font-serif text-lg text-brand-900">Tvar miestnosti</h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Začni predvoľbou a potom dolaď rohy priamo na mape.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <NumberField
          label="Šírka (m)"
          value={w}
          step={0.5}
          onCommit={(v) => setW(Math.max(1, v))}
        />
        <NumberField
          label="Dĺžka (m)"
          value={h}
          step={0.5}
          onCommit={(v) => setH(Math.max(1, v))}
        />
      </div>
      <button
        type="button"
        onClick={() =>
          apply([
            [0, 0],
            [W, 0],
            [W, H],
            [0, H],
          ])
        }
        className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-brand-50 text-brand-800 text-sm font-medium hover:bg-brand-100"
      >
        ▭ Obdĺžnik {w} × {h} m
      </button>

      <div className="pt-3 border-t border-brand-100 space-y-2">
        <p className="text-xs text-slate-500">Tvar L — výrez v pravom dolnom rohu:</p>
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label="Výrez šírka (m)"
            value={cutW}
            step={0.5}
            onCommit={(v) => setCutW(Math.max(0.5, v))}
          />
          <NumberField
            label="Výrez dĺžka (m)"
            value={cutH}
            step={0.5}
            onCommit={(v) => setCutH(Math.max(0.5, v))}
          />
        </div>
        <button
          type="button"
          onClick={() =>
            apply([
              [0, 0],
              [W, 0],
              [W, H - CH],
              [W - CW, H - CH],
              [W - CW, H],
              [0, H],
            ])
          }
          className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-brand-50 text-brand-800 text-sm font-medium hover:bg-brand-100"
        >
          ⌐ Tvar L
        </button>
      </div>

      <p className="pt-3 border-t border-brand-100 text-xs text-slate-500">
        Plocha: {(polygonArea(room) / 10000).toFixed(1)} m² · rohov: {room.length}
      </p>
    </div>
  );
}

/** Číselný input, ktorý uloží až pri Enter / opustení poľa. */
function NumberField({
  label,
  value,
  step,
  onCommit,
}: {
  label: string;
  value: number;
  step: number;
  onCommit: (v: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? String(round1(value));

  function commit() {
    if (draft == null) return;
    const v = Number(draft.replace(",", "."));
    setDraft(null);
    if (Number.isFinite(v) && v !== round1(value)) onCommit(v);
  }

  return (
    <label className="block">
      <span className="block text-[11px] font-medium text-slate-500 mb-0.5">{label}</span>
      <input
        type="number"
        inputMode="decimal"
        step={step}
        value={shown}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className="w-full px-2.5 py-1.5 rounded-lg border border-brand-100 text-sm focus:outline-none focus:ring-2 focus:ring-brand-200 focus:border-brand-400"
      />
    </label>
  );
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="w-8 h-8 grid place-items-center rounded-full bg-white border border-brand-100 text-slate-600 shadow-sm shadow-brand-500/10 hover:bg-brand-50 hover:text-brand-700"
    >
      {children}
    </button>
  );
}

// ------------------------------------------------------------------ helpers

function snap(n: number): number {
  return Math.round(n / GRID_SNAP_CM) * GRID_SNAP_CM;
}

function normDeg(d: number): number {
  return Math.round((((d % 360) + 360) % 360) * 10) / 10;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function boundsOf(points: Pt[]) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

function polygonArea(points: Pt[]): number {
  let a = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) / 2;
}

function fitView(room: Pt[]): View {
  const b = boundsOf(room);
  return {
    x: b.minX - VIEW_MARGIN_CM,
    y: b.minY - VIEW_MARGIN_CM,
    w: b.maxX - b.minX + 2 * VIEW_MARGIN_CM,
    h: b.maxY - b.minY + 2 * VIEW_MARGIN_CM,
  };
}

/** factor > 1 = oddialenie. Bez stredu zoomuje okolo stredu pohľadu. */
function zoomView(v: View, factor: number, cx?: number, cy?: number): View {
  const w = Math.min(Math.max(v.w * factor, 100), 50_000);
  const f = w / v.w;
  const ox = cx ?? v.x + v.w / 2;
  const oy = cy ?? v.y + v.h / 2;
  return { x: ox - (ox - v.x) * f, y: oy - (oy - v.y) * f, w, h: v.h * f };
}

/**
 * Uložené pozície + dočasné umiestnenie neumiestnených stolov do radov
 * v hornej časti miestnosti (zľava doprava, zalamuje sa podľa šírky).
 */
function initialPlacements(tables: SeatingTable[], room: Pt[]): Map<number, Placement> {
  const b = boundsOf(room);
  const gap = 80;
  let cx = b.minX + gap;
  let cy = b.minY + gap;
  let rowH = 0;
  const out = new Map<number, Placement>();
  for (const t of tables) {
    if (t.mapX != null && t.mapY != null) {
      out.set(t.id, { x: t.mapX, y: t.mapY, rotation: t.mapRotation });
      continue;
    }
    const fp = getTableFootprintCm(t);
    if (cx + fp.width > b.maxX - gap && cx > b.minX + gap) {
      cx = b.minX + gap;
      cy += rowH + gap;
      rowH = 0;
    }
    out.set(t.id, {
      x: cx + fp.width / 2,
      y: cy + fp.height / 2,
      rotation: t.mapRotation,
    });
    cx += fp.width + gap;
    rowH = Math.max(rowH, fp.height);
  }
  return out;
}
