"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import {
  eventInstant,
  fontDef,
  fontFamily,
  initials,
  todayIn,
  WINDOW_LAYOUTS,
  type CountdownData,
  type Style,
} from "../lib/designs";
import { CONTENT, formatDate, unitLabel, weekday, type Lang } from "../lib/i18n";
import Ornaments, { Rings } from "./Ornaments";

/**
 * Plagát odpočtu — rovnaký v galérii šablón, náhľade editora aj na
 * verejnej stránke. Všetky rozmery sú v `cqi` (percento šírky plagátu),
 * takže sa dizajn len zmenší / zväčší.
 *
 * `demo` = pevné čísla bez tikania (galéria, chýbajúci dátum).
 */

const DEMO = { d: 128, h: 9, m: 41, s: 27 };
type Parts = { d: number; h: number; m: number; s: number };
type Phase = "before" | "today" | "after";

function useNow(enabled: boolean): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [enabled]);
  return now;
}

function computeParts(data: CountdownData, now: number | null): { phase: Phase; parts: Parts | null; since: number } {
  if (!data.date) return { phase: "before", parts: DEMO, since: 0 };
  if (now == null) return { phase: "before", parts: null, since: 0 };
  const target = eventInstant(data.date, data.time, data.timeZone).getTime();
  const diff = target - now;
  const isToday = todayIn(data.timeZone, now) === data.date;
  if (diff <= 0) {
    if (isToday) return { phase: "today", parts: null, since: 0 };
    return { phase: "after", parts: null, since: Math.floor(-diff / 86_400_000) };
  }
  return {
    phase: "before",
    parts: {
      d: Math.floor(diff / 86_400_000),
      h: Math.floor(diff / 3_600_000) % 24,
      m: Math.floor(diff / 60_000) % 60,
      s: Math.floor(diff / 1000) % 60,
    },
    since: 0,
  };
}

export default function Poster({
  data,
  demo = false,
  className,
  rounded = true,
}: {
  data: CountdownData;
  demo?: boolean;
  className?: string;
  rounded?: boolean;
}) {
  const now = useNow(!demo && Boolean(data.date));
  const { phase, parts, since } = demo
    ? { phase: "before" as Phase, parts: DEMO, since: 0 }
    : computeParts(data, now);

  const s = data.style;
  const c = CONTENT[data.lang];
  const std = data.kind === "save-the-date";

  // Automatické zmestenie: keď obsah (dlhé mená, správa…) pretečie plagát,
  // celý sa rovnomerne zmenší. Pri zmene obsahu alebo po načítaní písiem
  // sa meria odznova od 100 % (kľúč `fitKey`).
  const boxRef = useRef<HTMLDivElement>(null);
  const [fontsVersion, setFontsVersion] = useState(0);
  const fitKey = JSON.stringify([
    data.name1, data.name2, data.joiner, data.place, data.message, data.kind,
    data.lang, data.date, data.time, Boolean(data.image), s, fontsVersion,
  ]);
  const [fitState, setFitState] = useState({ key: "", fit: 1 });
  const fit = fitState.key === fitKey ? fitState.fit : 1;

  useEffect(() => {
    const fonts = typeof document !== "undefined" ? document.fonts : undefined;
    if (!fonts?.addEventListener) return;
    const bump = () => setFontsVersion((v) => v + 1);
    fonts.addEventListener("loadingdone", bump);
    return () => fonts.removeEventListener("loadingdone", bump);
  }, []);

  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      if (!el.clientHeight || !el.clientWidth) return;
      const over = Math.max(el.scrollHeight / el.clientHeight, el.scrollWidth / el.clientWidth);
      if (over <= 1.005) return;
      setFitState((prev) => {
        const current = prev.key === fitKey ? prev.fit : 1;
        return { key: fitKey, fit: Math.max(0.4, (current / over) * 0.99) };
      });
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
    return () => ro.disconnect();
  }, [fitKey]);

  const hasWindow = WINDOW_LAYOUTS.includes(s.layout);
  const bgImage = data.image && !hasWindow ? data.image : null;
  const ts = s.textScale;

  const background = s.bg2 ? `linear-gradient(160deg, ${s.bg} 0%, ${s.bg2} 100%)` : s.bg;
  const muted = `color-mix(in srgb, ${s.text} 72%, transparent)`;

  const rootStyle: CSSProperties & Record<`--${string}`, string> = {
    "--cd-accent": s.accent,
    "--cd-text": s.text,
    position: "relative",
    aspectRatio: "4 / 5",
    overflow: "hidden",
    background,
    color: s.text,
    fontFamily: fontFamily(s.bodyFont),
    borderRadius: rounded ? "3cqi" : 0,
    isolation: "isolate",
  };

  const dateText = data.date ? formatDate(data.lang, data.date, s.dateStyle) : formatDate(data.lang, "2027-06-12", s.dateStyle);
  const meta = [dateText, data.time].filter(Boolean).join(" · ");

  const kicker = (
    <Kicker data={data} label={data.kind === "save-the-date" ? c.saveTheDate : c.kicker} />
  );

  const names = <Names data={data} big={s.layout === "editorial"} />;

  const countdown = std ? null : (
    <Countdown style={s} lang={data.lang} phase={phase} parts={parts} since={since} editorial={s.layout === "editorial"} kind={data.kind} />
  );

  const align = s.layout === "editorial" ? "left" : "center";
  const bigFont = fontDef(s.nameFont).kind === "script" ? s.bodyFont : s.nameFont;
  const stdDetails = (
    <div style={{ textAlign: align }}>
      <div style={{ fontSize: `calc(2.4cqi * ${ts})`, letterSpacing: "0.3em", textTransform: "uppercase", color: muted }}>
        {weekday(data.lang, data.date || "2027-06-12")}
      </div>
      <div
        style={{
          fontFamily: fontFamily(bigFont),
          fontSize: `calc(${s.dateStyle === "long" ? 7.4 : 8.6}cqi * ${ts})`,
          lineHeight: 1.1,
          color: s.accent,
          marginTop: "1.2cqi",
          textTransform: s.uppercase ? "uppercase" : "none",
          fontVariantNumeric: "lining-nums",
        }}
      >
        {dateText}
      </div>
      {(data.time || data.place) && (
        <div style={{ fontSize: `calc(2.9cqi * ${ts})`, marginTop: "1.6cqi", color: muted, letterSpacing: "0.08em" }}>
          {[data.time, data.place].filter(Boolean).join(" · ")}
        </div>
      )}
    </div>
  );

  const details = std ? stdDetails : (
    <div style={{ textAlign: align }}>
      <div
        style={{
          fontSize: `calc(3.4cqi * ${ts})`,
          letterSpacing: "0.18em",
          textTransform: "uppercase",
          color: s.text,
          fontWeight: 500,
        }}
      >
        {meta}
      </div>
      {data.place && (
        <div style={{ fontSize: `calc(2.9cqi * ${ts})`, marginTop: "1.2cqi", color: muted, letterSpacing: "0.06em" }}>
          {data.place}
        </div>
      )}
    </div>
  );

  const message = data.message ? (
    <p
      style={{
        fontSize: `calc(3.1cqi * ${ts})`,
        fontStyle: "italic",
        color: muted,
        margin: 0,
        lineHeight: 1.45,
        textAlign: s.layout === "editorial" ? "left" : "center",
        maxWidth: "70cqi",
        marginInline: s.layout === "editorial" ? 0 : "auto",
        whiteSpace: "pre-line",
      }}
    >
      {data.message}
    </p>
  ) : null;

  const footnote =
    data.kind === "save-the-date" ? (
      <div style={{ fontSize: `calc(2.3cqi * ${ts})`, letterSpacing: "0.25em", textTransform: "uppercase", color: muted, textAlign: s.layout === "editorial" ? "left" : "center" }}>
        {c.invitation}
      </div>
    ) : null;

  const divider = <Divider color={s.accent} />;

  let body: ReactNode;
  if (s.layout === "editorial") {
    body = (
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "11cqi 10cqi", gap: "4cqi" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "3cqi" }}>
          {kicker}
          <span style={{ fontSize: `calc(2.4cqi * ${ts})`, letterSpacing: "0.2em", textTransform: "uppercase", color: muted }}>
            {data.date ? data.date.slice(0, 4) : "2027"}
          </span>
        </div>
        <div>
          {names}
          <div style={{ height: 1, background: s.accent, margin: "4cqi 0", width: "24cqi" }} />
          {details}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "3cqi" }}>
          {countdown}
          {message}
          {footnote}
        </div>
      </div>
    );
  } else if (hasWindow) {
    const isPolaroid = s.layout === "polaroid";
    body = (
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: s.layout === "top" ? "flex-start" : "safe center",
          padding: s.layout === "top" ? "0 9cqi 9cqi" : "9cqi 9cqi",
          gap: "3.2cqi",
          textAlign: "center",
        }}
      >
        <PhotoWindow data={data} />
        {!isPolaroid && kicker}
        {!isPolaroid && names}
        {isPolaroid && kicker}
        {details}
        {countdown}
        {message}
        {footnote}
      </div>
    );
  } else {
    body = (
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          // „safe“: pri pretečení ide obsah iba dole, takže ho meranie zachytí celý.
          justifyContent: "safe center",
          padding: "13cqi 11cqi",
          gap: "3.6cqi",
          textAlign: "center",
        }}
      >
        {s.ornament === "rings" && <Rings color={s.accent} />}
        {kicker}
        {names}
        {divider}
        {details}
        {countdown}
        {message}
        {footnote}
      </div>
    );
  }

  return (
    <div className={className} style={{ containerType: "inline-size" }}>
      <div className="cd-poster" style={rootStyle} aria-label={`${data.name1} ${data.joiner} ${data.name2} — ${meta}`}>
        {bgImage && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={bgImage}
              alt=""
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: `50% ${s.focusY}%`, zIndex: 0 }}
            />
            <div style={{ position: "absolute", inset: 0, zIndex: 0, background: `color-mix(in srgb, ${s.bg} ${Math.round(s.overlay * 100)}%, transparent)` }} />
          </>
        )}
        <div style={{ position: "absolute", inset: 0, zIndex: 1, overflow: "hidden" }}>
          {s.ornament !== "rings" && <Ornaments kind={s.ornament} accent={s.accent} text={s.text} bg2={s.bg2 ?? s.accent} />}
          <FrameLayer style={s} />
        </div>
        <div
          ref={boxRef}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: `${100 / fit}%`,
            height: `${100 / fit}%`,
            transform: fit < 1 ? `scale(${fit})` : undefined,
            transformOrigin: "0 0",
            zIndex: 2,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          {body}
        </div>
      </div>
    </div>
  );
}

function Kicker({ data, label }: { data: CountdownData; label: string }) {
  const s = data.style;
  const std = data.kind === "save-the-date";
  if (std) {
    return (
      <div
        style={{
          fontFamily: fontFamily(s.nameFont),
          fontSize: `calc(${fontDef(s.nameFont).kind === "script" ? 8.5 : 6}cqi * ${s.textScale})`,
          color: s.accent,
          lineHeight: 1,
          textTransform: fontDef(s.nameFont).kind === "script" ? "none" : "uppercase",
          letterSpacing: fontDef(s.nameFont).kind === "script" ? 0 : "0.12em",
        }}
      >
        {label}
      </div>
    );
  }
  return (
    <div
      style={{
        fontSize: `calc(2.5cqi * ${s.textScale})`,
        letterSpacing: "0.38em",
        textTransform: "uppercase",
        color: s.accent,
        fontWeight: 600,
      }}
    >
      {label}
    </div>
  );
}

function Names({ data, big }: { data: CountdownData; big: boolean }) {
  const s = data.style;
  const f = fontDef(s.nameFont);
  const a = data.name1.trim() || (data.name2.trim() ? "" : "Ema");
  const b = data.name2.trim() || (data.name1.trim() ? "" : "Adam");
  const joiner = data.joiner.trim() || "&";
  const base = (big ? 15 : 11.5) * s.nameScale * f.optical;
  // Odhad šírky (znak ≈ 0,52 em) — mená sa musia zmestiť do ~80 % šírky plagátu.
  const em = s.uppercase ? 0.72 : f.kind === "display" ? 0.64 : 0.55;
  const room = big ? 82 : 78;
  const oneLine = !big && a && b && (a.length + b.length + 2) * base * em <= room;
  const longest = oneLine ? a.length + b.length + 2 : Math.max(a.length, b.length, 1);
  const size = Math.min(base, room / (longest * em));
  const nameStyle: CSSProperties = {
    fontFamily: fontFamily(s.nameFont),
    fontSize: `${size}cqi`,
    lineHeight: f.kind === "script" ? 1.05 : 0.98,
    textTransform: s.uppercase ? "uppercase" : "none",
    letterSpacing: s.uppercase && f.kind !== "script" ? "0.04em" : f.kind === "display" ? "0.01em" : 0,
    color: s.text,
    overflowWrap: "normal",
    margin: 0,
    fontWeight: f.weight >= 700 ? 700 : 400,
  };
  const joinerEl = (
    <span
      style={{
        fontFamily: fontDef(s.nameFont).kind === "script" ? fontFamily(s.nameFont) : fontFamily("instrument"),
        fontStyle: "italic",
        color: s.accent,
        fontSize: oneLine ? "0.75em" : `${size * 0.55}cqi`,
        textTransform: "none",
        margin: oneLine ? "0 0.18em" : 0,
        display: oneLine ? "inline" : "block",
        lineHeight: 1.1,
      }}
    >
      {joiner}
    </span>
  );

  if (!a || !b) return <h1 style={nameStyle}>{a || b}</h1>;
  if (oneLine) {
    return (
      <h1 style={nameStyle}>
        {a}
        {joinerEl}
        {b}
      </h1>
    );
  }
  return (
    <h1 style={{ ...nameStyle, textAlign: big ? "left" : "center" }}>
      <span style={{ display: "block" }}>{a}</span>
      {joinerEl}
      <span style={{ display: "block" }}>{b}</span>
    </h1>
  );
}

function Divider({ color }: { color: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "2cqi", width: "34cqi" }} aria-hidden="true">
      <span style={{ flex: 1, height: 1, background: color, opacity: 0.7 }} />
      <span style={{ width: "1.3cqi", height: "1.3cqi", background: color, transform: "rotate(45deg)" }} />
      <span style={{ flex: 1, height: 1, background: color, opacity: 0.7 }} />
    </div>
  );
}

function PhotoWindow({ data }: { data: CountdownData }) {
  const s = data.style;
  // Save the Date má väčší nadpis — okno s fotkou sa zmenší, aby sa všetko zmestilo.
  const k = data.kind === "save-the-date" ? 0.78 : 1;
  const img = data.image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={data.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `50% ${s.focusY}%`, display: "block" }} />
  ) : (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: `linear-gradient(150deg, color-mix(in srgb, ${s.accent} 35%, ${s.bg}) 0%, color-mix(in srgb, ${s.accent} 12%, ${s.bg2 ?? s.bg}) 100%)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: fontFamily(s.nameFont),
        color: s.text,
        fontSize: "11cqi",
      }}
    >
      {initials(data) || "E & A"}
    </div>
  );

  switch (s.layout) {
    case "top":
      return (
        <div style={{ position: "relative", alignSelf: "stretch", marginInline: "-9cqi", height: `${62 * k}cqi`, marginBottom: "1cqi", flexShrink: 0 }}>
          {img}
          <div style={{ position: "absolute", inset: 0, background: `linear-gradient(to bottom, transparent 55%, ${s.bg} 100%)` }} />
        </div>
      );
    case "arch":
      return (
        <div style={{ padding: "1.4cqi", border: `1px solid ${s.accent}`, borderRadius: `${32 * k}cqi ${32 * k}cqi 2cqi 2cqi`, flexShrink: 0 }}>
          <div style={{ width: `${50 * k}cqi`, height: `${56 * k}cqi`, borderRadius: `${30 * k}cqi ${30 * k}cqi 1.2cqi 1.2cqi`, overflow: "hidden" }}>{img}</div>
        </div>
      );
    case "circle":
      return (
        <div style={{ padding: "1.4cqi", border: `1px solid ${s.accent}`, borderRadius: "50%", flexShrink: 0 }}>
          <div style={{ width: `${44 * k}cqi`, height: `${44 * k}cqi`, borderRadius: "50%", overflow: "hidden" }}>{img}</div>
        </div>
      );
    case "polaroid": {
      const f = fontDef(s.nameFont);
      const a = data.name1.trim() || "Ema";
      const b = data.name2.trim() || "Adam";
      return (
        <div
          className="cd-sway"
          style={{
            background: "#fffdf9",
            padding: "2.6cqi 2.6cqi 2cqi",
            boxShadow: "0 2cqi 5cqi rgba(0,0,0,0.18)",
            transform: "rotate(-3deg)",
            flexShrink: 0,
            animationDuration: "9s",
          }}
        >
          <div style={{ width: `${52 * k}cqi`, height: `${50 * k}cqi`, overflow: "hidden", background: "#eee" }}>{img}</div>
          <div
            style={{
              fontFamily: fontFamily(s.nameFont),
              fontSize: `${7.2 * s.nameScale * f.optical}cqi`,
              color: "#2d2a26",
              textAlign: "center",
              marginTop: "1.6cqi",
              lineHeight: 1.1,
              textTransform: s.uppercase ? "uppercase" : "none",
              maxWidth: "52cqi",
              overflowWrap: "anywhere",
            }}
          >
            {data.name1.trim() && data.name2.trim() ? `${a} ${data.joiner || "&"} ${b}` : data.name1.trim() || data.name2.trim() || `${a} & ${b}`}
          </div>
        </div>
      );
    }
    default:
      return null;
  }
}

function FrameLayer({ style: s }: { style: Style }) {
  const line = `1px solid ${s.accent}`;
  const box = (inset: string, extra: CSSProperties = {}): CSSProperties => ({ position: "absolute", inset, pointerEvents: "none", ...extra });
  switch (s.frame) {
    case "thin":
      return <div style={box("4cqi", { border: line, opacity: 0.75 })} />;
    case "double":
      return <div style={box("3.5cqi", { border: `0.9cqi double ${s.accent}`, opacity: 0.85 })} />;
    case "inset":
      return (
        <>
          <div style={box("3cqi", { border: line, opacity: 0.8 })} />
          <div style={box("4.6cqi", { border: line, opacity: 0.45 })} />
        </>
      );
    case "rounded":
      return <div style={box("4cqi", { border: `0.35cqi solid ${s.accent}`, borderRadius: "7cqi", opacity: 0.8 })} />;
    case "dashed":
      return <div style={box("4cqi", { border: `0.35cqi dashed ${s.accent}`, borderRadius: "2cqi", opacity: 0.8 })} />;
    case "arch":
      return <div style={box("5cqi", { border: line, borderRadius: "40cqi 40cqi 2cqi 2cqi", opacity: 0.85 })} />;
    case "corners": {
      const w = `0.45cqi solid ${s.accent}`;
      const c = (pos: CSSProperties): CSSProperties => ({ position: "absolute", width: "13cqi", height: "13cqi", ...pos });
      return (
        <>
          <div style={c({ top: "4cqi", left: "4cqi", borderTop: w, borderLeft: w })} />
          <div style={c({ top: "4cqi", right: "4cqi", borderTop: w, borderRight: w })} />
          <div style={c({ bottom: "4cqi", left: "4cqi", borderBottom: w, borderLeft: w })} />
          <div style={c({ bottom: "4cqi", right: "4cqi", borderBottom: w, borderRight: w })} />
        </>
      );
    }
    case "deco": {
      const d = (pos: CSSProperties): CSSProperties => ({
        position: "absolute",
        width: "3cqi",
        height: "3cqi",
        background: s.accent,
        transform: "translate(-50%, -50%) rotate(45deg)",
        ...pos,
      });
      return (
        <>
          <div style={box("3.5cqi", { border: line })} />
          <div style={box("5.2cqi", { border: line, opacity: 0.6 })} />
          <div style={d({ top: "3.5cqi", left: "3.5cqi" })} />
          <div style={d({ top: "3.5cqi", left: "calc(100% - 3.5cqi)" })} />
          <div style={d({ top: "calc(100% - 3.5cqi)", left: "3.5cqi" })} />
          <div style={d({ top: "calc(100% - 3.5cqi)", left: "calc(100% - 3.5cqi)" })} />
          <div style={d({ top: "3.5cqi", left: "50%", width: "2cqi", height: "2cqi" })} />
          <div style={d({ top: "calc(100% - 3.5cqi)", left: "50%", width: "2cqi", height: "2cqi" })} />
        </>
      );
    }
    default:
      return null;
  }
}

function Countdown({
  style: s,
  lang,
  phase,
  parts,
  since,
  editorial,
  kind,
}: {
  style: Style;
  lang: Lang;
  phase: Phase;
  parts: Parts | null;
  since: number;
  editorial: boolean;
  kind: CountdownData["kind"];
}) {
  const c = CONTENT[lang];
  const ts = s.textScale;
  const digitFontId = fontDef(s.nameFont).kind === "script" ? s.bodyFont : s.nameFont;
  const digitFont = fontFamily(digitFontId);
  const align = editorial ? "flex-start" : "center";
  const muted = `color-mix(in srgb, ${s.text} 70%, transparent)`;

  if (phase === "today" || phase === "after") {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: align, gap: "1.2cqi" }}>
        <div style={{ fontFamily: fontFamily(s.nameFont), fontSize: `${8 * fontDef(s.nameFont).optical}cqi`, color: s.accent, lineHeight: 1.05 }}>
          {phase === "today" ? c.today : c.married}
        </div>
        {phase === "after" && since > 0 && (
          <div style={{ fontSize: `calc(2.6cqi * ${ts})`, letterSpacing: "0.22em", textTransform: "uppercase", color: muted }}>
            {c.together} {since} {unitLabel(lang, "d", since)}
          </div>
        )}
      </div>
    );
  }

  const units: [keyof Parts, number | null][] = [
    ["d", parts?.d ?? null],
    ["h", parts?.h ?? null],
    ["m", parts?.m ?? null],
  ];
  if (s.showSeconds) units.push(["s", parts?.s ?? null]);
  const fmt = (u: keyof Parts, v: number | null) => (v == null ? "–" : u === "d" ? String(v) : String(v).padStart(2, "0"));
  const label = (u: keyof Parts, v: number | null) => unitLabel(lang, u, v ?? 5);

  const until = kind === "countdown" && (
    <div style={{ fontSize: `calc(2.3cqi * ${ts})`, letterSpacing: "0.3em", textTransform: "uppercase", color: muted, marginBottom: "1.6cqi", textAlign: editorial ? "left" : "center" }}>
      {c.until}
    </div>
  );

  if (s.digits === "days") {
    const d = parts?.d ?? null;
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: align }}>
        {until}
        <div style={{ display: "flex", alignItems: "baseline", gap: "2cqi" }}>
          <span style={{ fontFamily: digitFont, fontSize: "17cqi", lineHeight: 0.9, color: s.accent, fontVariantNumeric: "tabular-nums" }}>
            {fmt("d", d)}
          </span>
          <span style={{ fontSize: `calc(3.4cqi * ${ts})`, letterSpacing: "0.2em", textTransform: "uppercase" }}>{label("d", d)}</span>
        </div>
      </div>
    );
  }

  if (s.digits === "line") {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: align }}>
        {until}
        <div style={{ display: "flex", alignItems: "flex-start", gap: "2.2cqi" }}>
          {units.map(([u, v], i) => (
            <div key={u} style={{ display: "flex", alignItems: "flex-start", gap: "2.2cqi" }}>
              {i > 0 && <span style={{ fontFamily: digitFont, fontSize: "8cqi", lineHeight: 1, color: s.accent }}>:</span>}
              <div style={{ textAlign: "center" }}>
                <div style={{ fontFamily: digitFont, fontSize: "9cqi", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{fmt(u, v)}</div>
                <div style={{ fontSize: `calc(1.8cqi * ${ts})`, letterSpacing: "0.2em", textTransform: "uppercase", color: muted, marginTop: "1cqi" }}>
                  {label(u, v)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const n = units.length;
  const cellW = n === 4 ? "15.5cqi" : "19cqi";
  const cell = (): CSSProperties => {
    switch (s.digits) {
      case "cards":
        return {
          background: `color-mix(in srgb, ${s.text} 7%, transparent)`,
          border: `1px solid color-mix(in srgb, ${s.text} 14%, transparent)`,
          borderRadius: "2.4cqi",
          padding: "2.4cqi 0 2cqi",
        };
      case "glass":
        return {
          background: "rgba(255,255,255,0.2)",
          border: "1px solid rgba(255,255,255,0.45)",
          backdropFilter: "blur(6px)",
          WebkitBackdropFilter: "blur(6px)",
          borderRadius: "2.6cqi",
          padding: "2.4cqi 0 2cqi",
          boxShadow: "0 1cqi 3cqi rgba(0,0,0,0.06)",
        };
      case "circles":
        return {
          border: `1px solid ${s.accent}`,
          borderRadius: "50%",
          aspectRatio: "1",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        };
      case "outline":
        return { border: `1px solid ${s.accent}`, padding: "2.2cqi 0 1.8cqi" };
      default:
        return { padding: "0.5cqi 0" };
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: align }}>
      {until}
      <div style={{ display: "flex", gap: s.digits === "plain" ? 0 : "2.2cqi", justifyContent: align }}>
        {units.map(([u, v], i) => (
          <div
            key={u}
            style={{
              width: cellW,
              textAlign: "center",
              ...cell(),
              ...(s.digits === "plain" && i > 0 ? { borderLeft: `1px solid color-mix(in srgb, ${s.accent} 60%, transparent)` } : {}),
            }}
          >
            <div
              style={{
                fontFamily: digitFont,
                fontSize: n === 4 ? "7.6cqi" : "9cqi",
                lineHeight: 1,
                color: s.digits === "outline" ? s.accent : s.text,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {fmt(u, v)}
            </div>
            <div style={{ fontSize: `calc(1.75cqi * ${ts})`, letterSpacing: "0.16em", textTransform: "uppercase", color: muted, marginTop: "1cqi" }}>
              {label(u, v)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
