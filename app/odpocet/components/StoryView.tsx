"use client";

import type { CSSProperties, MouseEvent, ReactNode } from "react";

import { fontDef, fontFamily, type CountdownData } from "../lib/designs";
import { CONTENT, formatDate, unitLabel, weekday } from "../lib/i18n";
import type { StoryBlock, StoryDoc, StoryTheme, TextLook } from "../lib/story";
import { computeParts, useNow, type Parts } from "./countdown-time";

/**
 * Vlastná stránka Save the Date / odpočtu z malých blokov. Rozmery sú
 * v `cqi` (percentá šírky stĺpca), takže náhľad v editore vyzerá rovnako
 * ako stránka na mobile.
 */
export default function StoryView({
  data,
  doc,
  slug,
  animate = false,
  fullPage = false,
  fillParent = false,
  selectedId,
  onSelect,
  children,
}: {
  data: CountdownData;
  doc: StoryDoc;
  /** Bez slugu (náhľad v editore) tlačidlo kalendára nikam nevedie. */
  slug?: string;
  animate?: boolean;
  fullPage?: boolean;
  /** Vyplní rodiča s pevnou výškou (náhľad v telefóne v editore). */
  fillParent?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** Zdieľanie a pod. pod stránkou (na rovnakom pozadí). */
  children?: ReactNode;
}) {
  const t = doc.theme;
  const now = useNow(Boolean(data.date));
  const { phase, parts } = computeParts(data, now);
  const background = t.bg2 ? `linear-gradient(170deg, ${t.bg} 0%, ${t.bg2} 100%)` : t.bg;
  const framed = t.card || t.frame !== "none";

  return (
    <div
      lang={data.lang}
      style={{
        background,
        color: t.text,
        fontFamily: fontFamily(t.body),
        minHeight: fullPage ? "100svh" : fillParent ? "100%" : undefined,
        display: "flex",
        flexDirection: "column",
      }}
      className={fullPage ? "flex-1" : undefined}
    >
      {/* Stĺpec sa natiahne na celú výšku a bloky sú zvislo v strede — rám tak vždy siaha po spodok. */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", width: "100%", maxWidth: 560, margin: "0 auto", padding: fullPage ? "clamp(16px, 5vh, 56px) 16px" : "16px" }}>
        <div style={{ containerType: "inline-size", flex: 1, display: "flex", flexDirection: "column" }}>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              position: "relative",
              padding: framed ? "11cqi 8cqi" : "4cqi 3cqi",
              background: t.card ? `color-mix(in srgb, ${t.bg} 55%, white)` : undefined,
              borderRadius: t.card ? (t.frame === "arch" ? "50cqi 50cqi 4cqi 4cqi" : "4cqi") : undefined,
              boxShadow: t.card ? "0 30px 60px -30px rgba(0,0,0,0.35)" : undefined,
              textAlign: t.align,
            }}
          >
            {t.frame !== "none" && <Frame theme={t} />}
            {/* Prázdna fotka je len v editore — hosťom sa neukáže. */}
            {doc.blocks.filter((b) => onSelect || b.type !== "photo" || b.url).map((b, i) => (
              <div
                key={b.id}
                data-story-id={b.id}
                onClick={
                  onSelect
                    ? (e: MouseEvent) => {
                        e.preventDefault();
                        onSelect(b.id);
                      }
                    : undefined
                }
                className={animate ? "story-in" : undefined}
                style={{
                  position: "relative",
                  animationDelay: animate ? `${Math.min(i, 10) * 90}ms` : undefined,
                  cursor: onSelect ? "pointer" : undefined,
                  outline: selectedId === b.id ? "2px dashed rgba(217,70,239,0.85)" : undefined,
                  outlineOffset: "1.5cqi",
                  borderRadius: "1cqi",
                  marginBottom: b.type === "spacer" ? 0 : "5cqi",
                }}
              >
                <Block block={b} data={data} theme={t} phase={phase} parts={parts} slug={slug} />
              </div>
            ))}
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

function Frame({ theme: t }: { theme: StoryTheme }) {
  const color = `color-mix(in srgb, ${t.accent} 65%, transparent)`;
  const radius = t.frame === "arch" ? "47cqi 47cqi 2cqi 2cqi" : "1.5cqi";
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: "3cqi",
        border: t.frame === "double" ? `0.9cqi double ${color}` : `1px solid ${color}`,
        borderRadius: radius,
        pointerEvents: "none",
      }}
    />
  );
}

/* ---------- pomocné ---------- */

const muted = (t: StoryTheme) => `color-mix(in srgb, ${t.text} 62%, transparent)`;

/** Farba textu podľa roly zo štýlu. */
export function roleColor(t: StoryTheme, role: TextLook["color"]): string {
  switch (role) {
    case "accent":
      return t.accent;
    case "muted":
      return muted(t);
    case "c1":
      return t.colors[0];
    case "c2":
      return t.colors[1];
    case "c3":
      return t.colors[2];
    default:
      return t.text;
  }
}

function fontOf(t: StoryTheme, role: TextLook["font"]) {
  return role === "heading" ? t.heading : role === "script" ? t.script : t.body;
}

/** Štýl textu podľa vzhľadu bloku; `base` = veľkosť v cqi pri size 1. */
function textStyle(t: StoryTheme, look: TextLook, base: number): CSSProperties {
  const id = fontOf(t, look.font);
  const f = fontDef(id);
  const script = f.kind === "script";
  return {
    fontFamily: fontFamily(id),
    fontWeight: f.weight,
    fontSize: `${base * look.size * f.optical}cqi`,
    color: roleColor(t, look.color),
    textTransform: look.upper && !script ? "uppercase" : "none",
    letterSpacing: look.upper && !script ? "0.22em" : script ? 0 : "0.01em",
    fontStyle: look.italic ? "italic" : "normal",
    lineHeight: script ? 1.15 : 1.3,
    margin: 0,
    overflowWrap: "break-word",
  };
}

function Block({
  block: b,
  data,
  theme: t,
  phase,
  parts,
  slug,
}: {
  block: StoryBlock;
  data: CountdownData;
  theme: StoryTheme;
  phase: "before" | "today" | "after";
  parts: Parts | null;
  slug?: string;
}) {
  const c = CONTENT[data.lang];
  const name1 = data.name1.trim() || "Ema";
  const name2 = data.name2.trim() || "Adam";
  const joiner = data.joiner.trim() || "&";
  const date = data.date || "2027-06-12";
  const center = t.align === "center";

  switch (b.type) {
    case "label":
      return <p style={textStyle(t, b.look, 3)}>{b.text}</p>;

    case "names": {
      const s = textStyle(t, b.look, 13);
      const amp: CSSProperties = { fontFamily: fontFamily(t.script), color: t.accent, fontSize: "0.7em", fontWeight: 400, textTransform: "none", letterSpacing: 0 };
      if (b.layout === "stacked") {
        return (
          <h1 style={{ ...s, lineHeight: 1.02 }}>
            <span style={{ display: "block" }}>{name1}</span>
            <span style={{ display: "block", ...amp, margin: "0.05em 0" }}>{joiner}</span>
            <span style={{ display: "block" }}>{name2}</span>
          </h1>
        );
      }
      return (
        <h1 style={s}>
          {name1} <span style={amp}>{joiner}</span> {name2}
        </h1>
      );
    }

    case "date": {
      const s = textStyle(t, b.look, 4.6);
      const day = weekday(data.lang, date);
      if (b.format === "big") {
        const [y, m, d] = date.split("-").map(Number);
        const month = new Intl.DateTimeFormat(data.lang, { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
        const side: CSSProperties = { ...s, fontSize: `${3.2 * b.look.size}cqi`, letterSpacing: "0.25em", textTransform: "uppercase" };
        return (
          <div style={{ display: "flex", alignItems: "center", justifyContent: center ? "center" : "flex-start", gap: "4cqi" }}>
            <div style={{ ...side, borderTop: `1px solid ${t.accent}`, borderBottom: `1px solid ${t.accent}`, padding: "1.4cqi 0", minWidth: "20cqi", textAlign: "center" }}>
              {b.weekday ? day : month}
            </div>
            <div style={{ ...s, fontSize: `${18 * b.look.size}cqi`, lineHeight: 1, color: b.look.color === "text" || b.look.color === "muted" ? t.accent : roleColor(t, b.look.color), letterSpacing: 0 }}>{d}</div>
            <div style={{ ...side, borderTop: `1px solid ${t.accent}`, borderBottom: `1px solid ${t.accent}`, padding: "1.4cqi 0", minWidth: "20cqi", textAlign: "center" }}>
              {b.weekday ? `${month} ${y}` : y}
            </div>
          </div>
        );
      }
      const text = formatDate(data.lang, date, b.format);
      return (
        <div>
          {b.weekday && <p style={{ ...s, fontSize: `${3 * b.look.size}cqi`, opacity: 0.75, marginBottom: "1cqi" }}>{day}</p>}
          <p style={s}>
            {text}
            {b.time && data.time ? ` · ${data.time}` : ""}
          </p>
        </div>
      );
    }

    case "place": {
      const place = data.place.trim() || "Miesto svadby";
      const s = textStyle(t, b.look, 4.2);
      const href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
      return (
        <p style={s}>
          {b.map && data.place.trim() ? (
            <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline", textDecorationColor: t.accent, textUnderlineOffset: "0.25em" }}>
              {place}
            </a>
          ) : (
            place
          )}
        </p>
      );
    }

    case "countdown":
      return <Countdown block={b} data={data} theme={t} phase={phase} parts={parts} center={center} />;

    case "photo": {
      const width = b.width === "full" ? "100%" : b.width === "wide" ? "82%" : "58%";
      const radius = b.shape === "arch" ? "999px 999px 2cqi 2cqi" : b.shape === "circle" ? "50%" : b.shape === "rounded" ? "4cqi" : "0";
      const aspect = b.shape === "circle" ? 1 : b.aspect;
      const img = b.url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={b.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `50% ${b.focusY}%`, display: "block" }} />
      ) : (
        <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", background: `color-mix(in srgb, ${t.accent} 14%, transparent)`, fontSize: "8cqi" }}>📷</div>
      );
      const frame = (
        <div style={{ aspectRatio: `1 / ${aspect}`, overflow: "hidden", borderRadius: radius, width: "100%" }}>{img}</div>
      );
      return (
        <figure style={{ margin: center ? "0 auto" : 0, width }}>
          {b.shape === "polaroid" ? (
            <div style={{ background: "#fff", padding: "3cqi 3cqi 9cqi", boxShadow: "0 18px 40px -18px rgba(0,0,0,0.45)", transform: "rotate(-2deg)" }}>{frame}</div>
          ) : (
            frame
          )}
          {b.caption && <figcaption style={{ ...textStyle(t, { font: "script", size: 1, color: "muted", upper: false, italic: false }, 5), marginTop: "2cqi", textAlign: "center" }}>{b.caption}</figcaption>}
        </figure>
      );
    }

    case "monogram": {
      const a = name1.charAt(0).toUpperCase();
      const z = name2.charAt(0).toUpperCase();
      const s = textStyle(t, b.look, 11);
      const box: CSSProperties =
        b.frame === "none"
          ? {}
          : {
              width: `${34 * b.look.size}cqi`,
              aspectRatio: b.frame === "arch" ? "4 / 5" : "1",
              border: `1px solid ${t.accent}`,
              borderRadius: b.frame === "arch" ? "999px 999px 0 0" : "50%",
              display: "grid",
              placeItems: "center",
              margin: center ? "0 auto" : 0,
              outline: `1px solid color-mix(in srgb, ${t.accent} 40%, transparent)`,
              outlineOffset: "1.5cqi",
            };
      return (
        <div style={box}>
          <p style={s}>
            {a}
            <span style={{ fontFamily: fontFamily(t.script), fontSize: "0.6em", color: t.accent, margin: "0 0.12em" }}>{joiner}</span>
            {z}
          </p>
        </div>
      );
    }

    case "text":
      return <p style={{ ...textStyle(t, b.look, 4.2), lineHeight: 1.6, whiteSpace: "pre-line", maxWidth: "88cqi", marginInline: center ? "auto" : 0 }}>{b.text}</p>;

    case "quote":
      return (
        <blockquote style={{ margin: 0, maxWidth: "86cqi", marginInline: center ? "auto" : 0 }}>
          <p style={{ ...textStyle(t, b.look, 5.2), lineHeight: 1.45, whiteSpace: "pre-line" }}>
            <span style={{ color: t.accent }}>“</span>
            {b.text}
            <span style={{ color: t.accent }}>”</span>
          </p>
          {b.author && <footer style={{ marginTop: "2cqi", fontSize: "2.8cqi", letterSpacing: "0.25em", textTransform: "uppercase", color: muted(t) }}>— {b.author}</footer>}
        </blockquote>
      );

    case "divider":
      return <Divider style={b.style} color={t.accent} center={center} />;

    case "button":
    case "calendar": {
      const href = b.type === "calendar" ? (slug ? `/save-the-date/${slug}/kalendar` : undefined) : b.url || undefined;
      const solid = b.variant === "solid";
      return (
        <a
          href={href}
          target={b.type === "button" ? "_blank" : undefined}
          rel={b.type === "button" ? "noopener noreferrer" : undefined}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "2cqi",
            minHeight: 44,
            padding: "2.6cqi 7cqi",
            borderRadius: 999,
            border: `1px solid ${t.accent}`,
            background: solid ? t.accent : "transparent",
            color: solid ? t.bg : t.accent,
            fontSize: "max(13px, 3cqi)",
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            textDecoration: "none",
          }}
        >
          {b.type === "calendar" && <span aria-hidden="true">🗓</span>}
          {b.label || (b.type === "calendar" ? c.addToCalendar : "Odkaz")}
        </a>
      );
    }

    case "spacer":
      return <div aria-hidden="true" style={{ height: `${b.size * 8}cqi` }} />;
  }
}

function Countdown({
  block: b,
  data,
  theme: t,
  phase,
  parts,
  center,
}: {
  block: Extract<StoryBlock, { type: "countdown" }>;
  data: CountdownData;
  theme: StoryTheme;
  phase: "before" | "today" | "after";
  parts: Parts | null;
  center: boolean;
}) {
  const c = CONTENT[data.lang];
  const heading = fontFamily(t.heading);
  const opt = fontDef(t.heading).optical;
  if (phase !== "before") {
    return <p style={{ fontFamily: fontFamily(t.script), fontSize: "10cqi", color: t.accent, margin: 0 }}>{phase === "today" ? c.today : c.married}</p>;
  }
  const small: CSSProperties = { fontSize: "2.5cqi", letterSpacing: "0.22em", textTransform: "uppercase", color: muted(t), marginTop: "1.2cqi" };
  const label = b.label && <p style={{ ...small, marginTop: 0, marginBottom: "3cqi" }}>{b.label}</p>;

  if (b.units === "days") {
    return (
      <div>
        {label}
        <div style={{ fontFamily: heading, fontSize: `${26 * opt}cqi`, lineHeight: 1, color: t.accent, fontVariantNumeric: "tabular-nums" }}>{parts ? parts.d : "–"}</div>
        <div style={{ ...small, fontSize: "3cqi" }}>
          {unitLabel(data.lang, "d", parts?.d ?? 5)} · {c.until}
        </div>
      </div>
    );
  }

  const units: (keyof Parts)[] = ["d", "h", "m", "s"];
  const cell = (u: keyof Parts): CSSProperties =>
    b.style === "cards"
      ? { background: `color-mix(in srgb, ${t.accent} 10%, transparent)`, border: `1px solid color-mix(in srgb, ${t.accent} 35%, transparent)`, borderRadius: "3cqi", padding: "3.5cqi 0 3cqi" }
      : b.style === "outline"
        ? { border: `1px solid ${t.accent}`, borderRadius: "50%", aspectRatio: "1", display: "grid", alignContent: "center" }
        : { padding: "1cqi 0", borderLeft: u === "d" ? undefined : `1px solid color-mix(in srgb, ${t.accent} 35%, transparent)` };
  return (
    <div>
      {label}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: b.style === "minimal" ? 0 : "2.5cqi", maxWidth: "92cqi", marginInline: center ? "auto" : 0, textAlign: "center" }}>
        {units.map((u) => (
          <div key={u} style={cell(u)}>
            <div style={{ fontFamily: heading, fontSize: `${(b.style === "outline" ? 8 : 10) * opt}cqi`, lineHeight: 1, fontVariantNumeric: "tabular-nums", color: b.style === "minimal" ? t.accent : t.text }}>
              {parts ? String(parts[u]).padStart(u === "d" ? 1 : 2, "0") : "–"}
            </div>
            <div style={small}>{unitLabel(data.lang, u, parts?.[u] ?? 5)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Divider({ style, color, center }: { style: string; color: string; center: boolean }) {
  const line = (w: string) => <span style={{ flex: `0 1 ${w}`, height: 1, background: `color-mix(in srgb, ${color} 60%, transparent)` }} />;
  const wrap = (mid: ReactNode, w = "22cqi") => (
    <div aria-hidden="true" style={{ display: "flex", alignItems: "center", justifyContent: center ? "center" : "flex-start", gap: "3cqi", color }}>
      {line(w)}
      {mid}
      {line(w)}
    </div>
  );
  switch (style) {
    case "line":
      return <div aria-hidden="true" style={{ height: 1, width: "40cqi", margin: center ? "0 auto" : 0, background: color, opacity: 0.6 }} />;
    case "dots":
      return wrap(<span style={{ letterSpacing: "1.2em", fontSize: "2.4cqi", paddingLeft: "1.2em" }}>•••</span>, "14cqi");
    case "heart":
      return wrap(
        <svg viewBox="0 0 24 24" style={{ width: "4.5cqi", height: "4.5cqi" }} fill="currentColor">
          <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 5 6.4 5c2 0 3.4 1.1 4.1 2.3h3C14.2 6.1 15.6 5 17.6 5 21 5 23.1 8.4 21.6 11.8 19.5 16.4 12 21 12 21z" />
        </svg>,
      );
    case "leaf":
      return wrap(
        <svg viewBox="0 0 48 24" style={{ width: "10cqi", height: "5cqi" }} fill="none" stroke="currentColor" strokeWidth="1.2">
          <path d="M2 12h44" />
          <path d="M24 12c-4-6-10-8-14-7 1 5 7 8 14 7zM24 12c4-6 10-8 14-7-1 5-7 8-14 7zM24 12c-4 6-10 8-14 7 1-5 7-8 14-7zM24 12c4 6 10 8 14 7-1-5-7-8-14-7z" fill="currentColor" fillOpacity="0.15" />
        </svg>,
        "16cqi",
      );
    case "stars":
      return wrap(<span style={{ fontSize: "3.4cqi", letterSpacing: "0.6em", paddingLeft: "0.6em" }}>✦ ✦ ✦</span>, "14cqi");
    default:
      return wrap(<span style={{ width: "2.2cqi", height: "2.2cqi", transform: "rotate(45deg)", border: `1px solid ${color}`, display: "inline-block" }} />);
  }
}
