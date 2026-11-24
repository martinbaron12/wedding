import type { CSSProperties } from "react";

import type { Ornament } from "../lib/designs";

/**
 * Ozdoby plagátu (SVG). Pozície sú pevné (žiadne Math.random), aby sa
 * server a klient zhodli pri hydratácii.
 */

const abs: CSSProperties = { position: "absolute", pointerEvents: "none" };

/** Vetvička s lístkami. */
function Sprig({ color, style }: { color: string; style: CSSProperties }) {
  const leaves = [
    [18, 22, -35], [30, 36, 30], [40, 52, -30], [54, 64, 35], [62, 82, -25], [78, 92, 40], [86, 110, -20],
  ];
  return (
    <svg viewBox="0 0 120 130" style={{ ...abs, ...style }} aria-hidden="true">
      <path d="M6 6 C 40 30, 60 70, 110 124" fill="none" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
      {leaves.map(([x, y, r], i) => (
        <ellipse key={i} cx={x} cy={y} rx="9" ry="3.6" fill={color} opacity={0.55 + (i % 3) * 0.15} transform={`rotate(${r} ${x} ${y})`} />
      ))}
    </svg>
  );
}

function Flower({ x, y, r, color, center }: { x: number; y: number; r: number; color: string; center: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="0" cy={-r * 0.55} rx={r * 0.38} ry={r * 0.6} fill={color} opacity="0.75" transform={`rotate(${a})`} />
      ))}
      <circle r={r * 0.22} fill={center} />
    </g>
  );
}

function FlowerCluster({ color, center, style }: { color: string; center: string; style: CSSProperties }) {
  return (
    <svg viewBox="0 0 140 140" style={{ ...abs, ...style }} aria-hidden="true">
      <path d="M10 10 C 50 20, 90 50, 120 120" fill="none" stroke={center} strokeWidth="1.2" opacity="0.6" />
      {[[34, 26, -30], [70, 54, 40], [96, 92, -40]].map(([x, y, rot], i) => (
        <ellipse key={i} cx={x} cy={y} rx="10" ry="3.8" fill={center} opacity="0.45" transform={`rotate(${rot} ${x} ${y})`} />
      ))}
      <Flower x={22} y={18} r={18} color={color} center={center} />
      <Flower x={54} y={40} r={12} color={color} center={center} />
      <Flower x={30} y={58} r={9} color={color} center={center} />
      <Flower x={84} y={70} r={10} color={color} center={center} />
    </svg>
  );
}

// x %, y %, veľkosť (cqi), oneskorenie (s)
const SPOTS: [number, number, number, number][] = [
  [8, 6, 2.4, 0], [22, 12, 1.4, 1.2], [38, 4, 1.8, 2.1], [62, 8, 1.2, 0.6], [80, 5, 2.2, 1.7], [92, 16, 1.4, 2.6],
  [6, 30, 1.2, 1.9], [94, 34, 1.8, 0.3], [4, 56, 2, 2.4], [96, 60, 1.2, 1.1], [10, 82, 1.6, 0.8], [26, 92, 2.2, 2.9],
  [48, 96, 1.3, 1.5], [70, 90, 1.9, 0.2], [88, 84, 1.4, 2.2], [16, 44, 1, 3], [84, 48, 1, 1.4], [54, 2, 1, 2.7],
];

function Star({ x, y, size, delay, color, sparkle }: { x: number; y: number; size: number; delay: number; color: string; sparkle?: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className="cd-twinkle"
      style={{ ...abs, left: `${x}%`, top: `${y}%`, width: `${size}cqi`, height: `${size}cqi`, animationDelay: `${delay}s` }}
      aria-hidden="true"
    >
      {sparkle ? (
        <path d="M10 0 C 11 7, 13 9, 20 10 C 13 11, 11 13, 10 20 C 9 13, 7 11, 0 10 C 7 9, 9 7, 10 0 Z" fill={color} />
      ) : (
        <path d="M10 1 L12.4 7.4 L19 7.6 L13.8 11.6 L15.6 18.2 L10 14.4 L4.4 18.2 L6.2 11.6 L1 7.6 L7.6 7.4 Z" fill={color} />
      )}
    </svg>
  );
}

const HEARTS: [number, number, number][] = [
  [8, 3.2, 0], [20, 2, 4], [34, 2.6, 1.5], [50, 1.8, 6], [64, 3, 2.8], [78, 2.2, 7.5], [90, 2.8, 3.6], [44, 2.4, 5.2],
];

const CONFETTI: [number, number, number, number, 0 | 1 | 2][] = [
  [5, 2, 0, 0, 0], [14, 1.4, 3.5, 20, 1], [24, 1.8, 7, 60, 2], [33, 1.2, 1.5, 10, 0], [42, 2, 9, 80, 1], [51, 1.4, 4.5, 30, 2],
  [60, 1.8, 2.5, 50, 0], [69, 1.2, 6, 15, 1], [78, 2, 8, 70, 2], [87, 1.4, 0.8, 40, 0], [95, 1.6, 5, 25, 1], [19, 1.2, 10, 90, 2],
  [47, 1.6, 2, 35, 0], [73, 1.2, 9.5, 55, 1], [10, 1.6, 6.5, 45, 2], [90, 1.2, 3, 65, 0],
];

export default function Ornaments({
  kind,
  accent,
  text,
  bg2,
}: {
  kind: Ornament;
  accent: string;
  text: string;
  bg2: string;
}) {
  switch (kind) {
    case "leaves":
      return (
        <>
          <Sprig color={accent} style={{ top: "1.5cqi", left: "1.5cqi", width: "30cqi" }} />
          <Sprig color={accent} style={{ bottom: "1.5cqi", right: "1.5cqi", width: "30cqi", transform: "rotate(180deg)" }} />
        </>
      );
    case "flowers":
      return (
        <>
          <FlowerCluster color={accent} center={text} style={{ top: "1cqi", right: "1cqi", width: "32cqi", transform: "scaleX(-1)" }} />
          <FlowerCluster color={accent} center={text} style={{ bottom: "1cqi", left: "1cqi", width: "32cqi", transform: "scaleY(-1)" }} />
        </>
      );
    case "stars":
    case "sparkle":
      return (
        <>
          {SPOTS.map(([x, y, s, d], i) => (
            <Star key={i} x={x} y={y} size={s * (kind === "sparkle" ? 1.3 : 1)} delay={d} color={i % 3 === 0 ? text : accent} sparkle={kind === "sparkle"} />
          ))}
        </>
      );
    case "hearts":
      return (
        <>
          {HEARTS.map(([x, s, d], i) => (
            <svg
              key={i}
              viewBox="0 0 24 22"
              className="cd-float"
              style={{ ...abs, left: `${x}%`, bottom: "-6cqi", width: `${s}cqi`, animationDelay: `${d}s` }}
              aria-hidden="true"
            >
              <path d="M12 21 C 5 15, 0 11, 0 6 C 0 2.5, 2.8 0, 6 0 C 8.6 0, 10.6 1.6, 12 3.6 C 13.4 1.6, 15.4 0, 18 0 C 21.2 0, 24 2.5, 24 6 C 24 11, 19 15, 12 21 Z" fill={accent} opacity="0.7" />
            </svg>
          ))}
        </>
      );
    case "confetti":
      return (
        <>
          {CONFETTI.map(([x, s, d, rot, c], i) => (
            <span
              key={i}
              className="cd-fall"
              style={{
                ...abs,
                left: `${x}%`,
                top: "-10cqi",
                width: `${s}cqi`,
                height: `${i % 2 ? s : s * 2.2}cqi`,
                borderRadius: i % 3 === 0 ? "50%" : "1px",
                background: [accent, text, bg2][c],
                opacity: 0.75,
                transform: `rotate(${rot}deg)`,
                animationDelay: `${d}s`,
              }}
              aria-hidden="true"
            />
          ))}
        </>
      );
    case "petals":
      return (
        <>
          {CONFETTI.map(([x, sz, d, rot, c], i) => (
            <span
              key={i}
              className="cd-fall"
              style={{
                ...abs,
                left: `${x}%`,
                top: "-10cqi",
                width: `${sz * 1.6}cqi`,
                height: `${sz * 2.4}cqi`,
                borderRadius: "80% 0 80% 0",
                background: c === 1 ? bg2 : accent,
                opacity: 0.55,
                transform: `rotate(${rot}deg)`,
                animationDelay: `${d * 1.3}s`,
                animationDuration: "15s",
              }}
              aria-hidden="true"
            />
          ))}
        </>
      );
    case "dots":
      return (
        <div
          aria-hidden="true"
          style={{
            ...abs,
            inset: 0,
            backgroundImage: `radial-gradient(${accent} 22%, transparent 24%)`,
            backgroundSize: "7cqi 7cqi",
            opacity: 0.22,
            // V strede bodky miznú, aby text ostal čitateľný.
            maskImage: "radial-gradient(ellipse 60% 55% at center, transparent 40%, black 90%)",
            WebkitMaskImage: "radial-gradient(ellipse 60% 55% at center, transparent 40%, black 90%)",
          }}
        />
      );
    case "waves":
      return (
        <svg viewBox="0 0 200 70" preserveAspectRatio="none" style={{ ...abs, left: 0, right: 0, bottom: 0, width: "100%", height: "22cqi" }} aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <path
              key={i}
              d={`M0 ${30 + i * 10} C 40 ${18 + i * 10}, 60 ${42 + i * 10}, 100 ${30 + i * 10} S 160 ${18 + i * 10}, 200 ${30 + i * 10} L 200 70 L 0 70 Z`}
              fill={[bg2, accent, text, accent][i]}
              opacity={[0.5, 0.35, 0.18, 0.25][i]}
            />
          ))}
        </svg>
      );
    default:
      return null;
  }
}

/** Dva prepletené prstene — ozdoba nad menami. */
export function Rings({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 64 36" style={{ width: "14cqi", height: "auto", display: "block", margin: "0 auto" }} aria-hidden="true">
      <circle cx="24" cy="20" r="13" fill="none" stroke={color} strokeWidth="2" />
      <circle cx="40" cy="20" r="13" fill="none" stroke={color} strokeWidth="2" />
      <path d="M40 4 l3 -3 l3 3 l-3 3 z" fill={color} />
    </svg>
  );
}
