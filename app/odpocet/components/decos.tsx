import type { ReactNode } from "react";

import { decoInfo, type DecoId } from "../lib/canvas";

/**
 * Ozdobné linky a tvary voľného plagátu. Každý prvok je SVG so šírkou 200
 * a výškou podľa `DECOS[].h`; `sw` je hrúbka čiary (násobí sa nastavením vrstvy).
 */

const W = 200;
const r1 = (n: number) => Math.round(n * 100) / 100;

/** Lístok (elipsa) so stredom v x,y otočený o `deg`. */
const leaf = (x: number, y: number, deg: number, rx = 6, ry = 2.4, key?: string | number) => (
  <ellipse key={key} cx={r1(x)} cy={r1(y)} rx={rx} ry={ry} transform={`rotate(${r1(deg)} ${r1(x)} ${r1(y)})`} fill="currentColor" stroke="none" />
);

/** Štvorcípa iskra so stredom x,y a polomerom r. */
const sparklePath = (x: number, y: number, r: number) => {
  const k = r * 0.22;
  return `M${x} ${y - r} Q${x + k} ${y - k} ${x + r} ${y} Q${x + k} ${y + k} ${x} ${y + r} Q${x - k} ${y + k} ${x - r} ${y} Q${x - k} ${y - k} ${x} ${y - r}Z`;
};

const heartPath = (x: number, y: number, s: number) =>
  `M${x} ${y + s * 0.9} C${x - s * 1.6} ${y - s * 0.1} ${x - s * 0.9} ${y - s * 1.3} ${x} ${y - s * 0.45} C${x + s * 0.9} ${y - s * 1.3} ${x + s * 1.6} ${y - s * 0.1} ${x} ${y + s * 0.9}Z`;

function scallopCircle(cx: number, cy: number, r: number, n: number) {
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
  const bump = r * Math.sin(Math.PI / n) * 1.05;
  return `M${r1(pts[0][0])} ${r1(pts[0][1])} ` + pts.map((_, i) => `A${r1(bump)} ${r1(bump)} 0 0 1 ${r1(pts[(i + 1) % n][0])} ${r1(pts[(i + 1) % n][1])}`).join(" ") + "Z";
}

function render(id: DecoId, sw: number): ReactNode {
  const y = 12;
  const line = (x1: number, x2: number, yy = y) => <line x1={x1} y1={yy} x2={x2} y2={yy} />;
  switch (id) {
    case "line-diamond":
      return (
        <>
          {line(0, 86)}
          {line(114, W)}
          <path d="M100 5 L107 12 L100 19 L93 12Z" />
        </>
      );
    case "line-dot":
      return (
        <>
          {line(0, 90)}
          {line(110, W)}
          <circle cx={100} cy={y} r={3.2} fill="currentColor" stroke="none" />
        </>
      );
    case "line-heart":
      return (
        <>
          {line(0, 86)}
          {line(114, W)}
          <path d={heartPath(100, 12.5, 6)} fill="currentColor" stroke="none" />
        </>
      );
    case "line-stars":
      return (
        <>
          {line(0, 74)}
          {line(126, W)}
          <path d={sparklePath(100, 12, 7)} fill="currentColor" stroke="none" />
          <path d={sparklePath(86, 12, 3.5)} fill="currentColor" stroke="none" />
          <path d={sparklePath(114, 12, 3.5)} fill="currentColor" stroke="none" />
        </>
      );
    case "line-circle":
      return (
        <>
          {line(0, 92)}
          {line(108, W)}
          <circle cx={100} cy={y} r={6} />
        </>
      );
    case "line-double":
      return (
        <>
          {line(0, W, 9)}
          {line(0, W, 15)}
        </>
      );
    case "line-taper":
      return <path d={`M0 12 Q100 ${12 - 1.6 * sw} 200 12 Q100 ${12 + 1.6 * sw} 0 12Z`} fill="currentColor" stroke="none" />;
    case "line-dashed":
      return <line x1={0} y1={y} x2={W} y2={y} strokeDasharray="10 7" />;
    case "line-dotted":
      return <line x1={2} y1={y} x2={W - 2} y2={y} strokeDasharray={`0 ${6 + sw * 2}`} strokeWidth={sw * 3} />;
    case "wave":
      return <path d={`M0 12 ${Array.from({ length: 8 }, (_, i) => `Q${i * 25 + 6.25} ${i % 2 ? 19 : 5} ${i * 25 + 12.5} 12 T${i * 25 + 25} 12`).join(" ")}`} />;
    case "scallop":
      return <path d={`M0 8 ${Array.from({ length: 10 }, (_, i) => `A10 10 0 0 0 ${(i + 1) * 20} 8`).join(" ")}`} />;
    case "flourish":
      return (
        <>
          <path d="M0 20 H58 C70 20 76 12 84 12 C92 12 94 20 88 23 C82 26 78 18 86 15" />
          <path d="M200 20 H142 C130 20 124 12 116 12 C108 12 106 20 112 23 C118 26 122 18 114 15" />
          <path d="M100 8 L105 20 L100 32 L95 20Z" fill="currentColor" stroke="none" />
        </>
      );
    case "branch":
      return (
        <>
          <path d="M10 26 C60 18 140 18 190 26" />
          {Array.from({ length: 9 }, (_, i) => {
            const x = 22 + i * 19.5;
            const yy = 26 - Math.sin((x / 200) * Math.PI) * 8;
            return [leaf(x, yy - 5, -35, 6, 2.4, `a${i}`), leaf(x + 8, yy + 4, 35, 6, 2.4, `b${i}`)];
          })}
        </>
      );
    case "laurel-line":
      return (
        <>
          <path d="M20 22 C50 28 75 26 94 20" />
          <path d="M180 22 C150 28 125 26 106 20" />
          {Array.from({ length: 5 }, (_, i) => {
            const t = i / 5;
            const x = 26 + t * 64;
            return [leaf(x, 17 - t * 2, -25, 6.5, 2.6, `l${i}`), leaf(x + 4, 28 - t * 3, 25, 6.5, 2.6, `m${i}`), leaf(W - x, 17 - t * 2, 25, 6.5, 2.6, `r${i}`), leaf(W - x - 4, 28 - t * 3, -25, 6.5, 2.6, `s${i}`)];
          })}
          <circle cx={100} cy={20} r={3} fill="currentColor" stroke="none" />
        </>
      );
    case "deco-line":
      return (
        <>
          {line(0, 70, 20)}
          {line(130, W, 20)}
          {line(20, 76, 14)}
          {line(124, 180, 14)}
          {line(20, 76, 26)}
          {line(124, 180, 26)}
          <path d="M100 6 L114 20 L100 34 L86 20Z" />
          <path d="M100 13 L107 20 L100 27 L93 20Z" fill="currentColor" stroke="none" />
        </>
      );
    case "ring":
      return <circle cx={100} cy={100} r={94} />;
    case "ring-double":
      return (
        <>
          <circle cx={100} cy={100} r={95} />
          <circle cx={100} cy={100} r={86} />
        </>
      );
    case "scallop-circle":
      return <path d={scallopCircle(100, 100, 88, 20)} />;
    case "wreath":
      return (
        <>
          <circle cx={100} cy={100} r={80} />
          {Array.from({ length: 28 }, (_, i) => {
            const a = (i / 28) * 360;
            const rad = (a * Math.PI) / 180;
            const rr = i % 2 ? 88 : 72;
            return leaf(100 + rr * Math.cos(rad), 100 + rr * Math.sin(rad), a + (i % 2 ? 60 : -60), 8, 3, i);
          })}
        </>
      );
    case "arch":
      return <path d="M6 246 V100 A94 94 0 0 1 194 100 V246 Z" />;
    case "arch-double":
      return (
        <>
          <path d="M4 248 V100 A96 96 0 0 1 196 100 V248 Z" />
          <path d="M14 238 V100 A86 86 0 0 1 186 100 V238 Z" />
        </>
      );
    case "corners":
      return (
        <>
          <rect x={14} y={14} width={172} height={222} />
          {[
            [6, 6, 1, 1],
            [194, 6, -1, 1],
            [6, 244, 1, -1],
            [194, 244, -1, -1],
          ].map(([x, yy, dx, dy], i) => (
            <g key={i}>
              <path d={`M${x} ${yy + dy * 30} V${yy} H${x + dx * 30}`} />
              <circle cx={x + dx * 14} cy={yy + dy * 14} r={2.6} fill="currentColor" stroke="none" />
            </g>
          ))}
        </>
      );
    case "frame-double":
      return (
        <>
          <rect x={4} y={4} width={192} height={242} rx={6} />
          <rect x={13} y={13} width={174} height={224} rx={3} />
        </>
      );
    case "octagon":
      return <path d="M60 6 H140 L194 60 V140 L140 194 H60 L6 140 V60 Z" />;
    case "diamond":
      return (
        <>
          <path d="M100 4 L196 100 L100 196 L4 100Z" />
          <path d="M100 18 L182 100 L100 182 L18 100Z" />
        </>
      );
    case "heart":
      return <path d={heartPath(100, 98, 95)} transform="translate(0 -6) scale(1 0.98)" />;
    case "rings":
      return (
        <>
          <circle cx={74} cy={72} r={52} />
          <circle cx={126} cy={72} r={52} />
          <path d={sparklePath(100, 16, 9)} fill="currentColor" stroke="none" />
        </>
      );
    case "sparkle":
      return <path d={sparklePath(100, 100, 96)} fill="currentColor" stroke="none" />;
    case "ribbon":
      return <path d="M30 10 H170 L160 30 L170 50 H30 L40 30 Z M30 10 L4 18 L14 30 L4 42 L30 50 M170 10 L196 18 L186 30 L196 42 L170 50" />;
  }
}

/** Jeden ozdobný prvok, roztiahnutý na šírku rodiča. */
export function Deco({ id, color, stroke = 1 }: { id: DecoId; color: string; stroke?: number }) {
  const h = decoInfo(id).h;
  const sw = 1.6 * stroke;
  return (
    <svg viewBox={`0 0 ${W} ${h}`} width="100%" style={{ display: "block", overflow: "visible", color }} fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {render(id, sw)}
    </svg>
  );
}
