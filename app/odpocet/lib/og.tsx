import { ImageResponse } from "next/og";

import {
  eventInstant,
  fontDef,
  initials,
  isDark,
  rgba,
  todayIn,
  WINDOW_LAYOUTS,
  type CountdownData,
} from "./designs";
import { CONTENT, formatDate, unitLabel, weekday } from "./i18n";

/**
 * Obrázky odpočtu cez Satori (next/og): náhľad odkazu (OG 1200×630),
 * Instagram story (1080×1920) a štvorec (1080×1080). Satori vie iba
 * flexbox a TTF písma — tie sa sťahujú z Google Fonts iba so znakmi,
 * ktoré obrázok naozaj potrebuje.
 */

export type ImageFormat = "og" | "story" | "square";
export const FORMAT_SIZE: Record<ImageFormat, { width: number; height: number }> = {
  og: { width: 1200, height: 630 },
  story: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
};

type FontData = { name: string; data: ArrayBuffer; weight: 400 | 700; style: "normal" };

const fontCache = new Map<string, Promise<ArrayBuffer | null>>();

async function loadGoogleFont(family: string, weight: number, text: string): Promise<ArrayBuffer | null> {
  const key = `${family}:${weight}:${text}`;
  if (!fontCache.has(key)) {
    fontCache.set(
      key,
      (async () => {
        try {
          const url = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}&text=${encodeURIComponent(text)}`;
          const css = await (await fetch(url)).text();
          const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
          if (!src) return null;
          const res = await fetch(src);
          return res.ok ? await res.arrayBuffer() : null;
        } catch {
          return null;
        }
      })(),
    );
    if (fontCache.size > 200) fontCache.delete(fontCache.keys().next().value!);
  }
  return fontCache.get(key)!;
}

function phaseOf(data: CountdownData, now: number): { phase: "before" | "today" | "after"; days: number } {
  const target = eventInstant(data.date, data.time, data.timeZone).getTime();
  const diff = target - now;
  if (diff > 0) return { phase: "before", days: Math.floor(diff / 86_400_000) };
  if (todayIn(data.timeZone, now) === data.date) return { phase: "today", days: 0 };
  return { phase: "after", days: Math.floor(-diff / 86_400_000) };
}

/**
 * Vlastný dizajn (bloky / voľný plagát) nemá štýl šablóny — obrázok preberie
 * jeho farby, písma a prvú fotku, aby náhľad pri zdieľaní sedel s tým, čo hostia uvidia.
 */
function withCustomLook(data: CountdownData): CountdownData {
  const custom = data.custom;
  if (!custom) return data;
  const plain = { frame: "none" as const, uppercase: false, nameScale: 1, overlay: 0.35, focusY: 50 };
  if (custom.type === "blocks") {
    const t = custom.story.theme;
    const names = custom.story.blocks.find((b) => b.type === "names");
    const nameFont = names && "look" in names ? t[names.look.font] : t.script;
    const photo = custom.story.blocks.find((b) => b.type === "photo" && b.url);
    return {
      ...data,
      image: photo && photo.type === "photo" ? photo.url : null,
      style: { ...data.style, ...plain, bg: t.bg, bg2: t.bg2, text: t.text, accent: t.accent, nameFont, bodyFont: t.body, ...(photo && photo.type === "photo" ? { focusY: photo.focusY } : {}) },
    };
  }
  const layers = custom.canvas.layers;
  const texts = layers.filter((l) => l.type === "text").sort((a, b) => b.size - a.size);
  const main = texts[0];
  const small = texts.at(-1);
  const accent =
    texts.find((l) => l.color.toLowerCase() !== main?.color.toLowerCase())?.color ??
    layers.find((l) => l.type === "deco" || l.type === "shape" || l.type === "ornament")?.color ??
    main?.color ??
    data.style.accent;
  const photo = layers.find((l) => l.type === "image" && l.url);
  return {
    ...data,
    image: photo && photo.type === "image" ? photo.url : null,
    style: {
      ...data.style,
      ...plain,
      bg: custom.canvas.bg,
      bg2: custom.canvas.bg2,
      text: main?.color ?? data.style.text,
      accent,
      nameFont: main?.font ?? data.style.nameFont,
      bodyFont: small?.font ?? data.style.bodyFont,
      ...(photo && photo.type === "image" ? { focusY: photo.focusY } : {}),
    },
  };
}

export async function renderCountdownImage(input: CountdownData, format: ImageFormat, footer: string): Promise<ImageResponse> {
  const data = withCustomLook(input);
  const size = FORMAT_SIZE[format];
  const s = data.style;
  const c = CONTENT[data.lang];
  const { phase, days } = phaseOf(data, Date.now());
  const nameF = fontDef(s.nameFont);
  const bodyF = fontDef(s.bodyFont);
  const std = data.kind === "save-the-date";

  const a = data.name1.trim();
  const b = data.name2.trim();
  const joiner = data.joiner.trim() || "&";
  const namesLine = a && b ? `${a} ${joiner} ${b}` : a || b;
  const dateText = [formatDate(data.lang, data.date, s.dateStyle), data.time].filter(Boolean).join(" · ");
  const kicker = std ? c.saveTheDate : c.kicker;
  const daysText = phase === "before" ? String(days) : "";
  const daysLabel = phase === "before" ? unitLabel(data.lang, "d", days) : "";
  const statusText = phase === "today" ? c.today : phase === "after" ? c.married : c.until;
  const sinceText = phase === "after" && days > 0 ? `${c.together} ${days} ${unitLabel(data.lang, "d", days)}` : "";

  const upper = (t: string) => t.toLocaleUpperCase(data.lang);
  const nameText = s.uppercase ? upper(namesLine) : namesLine;
  const kickerText = std && nameF.kind === "script" ? kicker : upper(kicker);
  const bigDate = formatDate(data.lang, data.date, s.dateStyle);
  const day = weekday(data.lang, data.date);
  const stdMeta = [data.time, data.place].filter(Boolean).join(" · ");
  const nameChars = `${bigDate}${nameText}${kickerText}${daysText}${phase !== "before" ? statusText : ""}${initials(data)}&0123456789`;
  const bodyChars = `${bigDate}${upper(day)}${stdMeta}${upper(dateText)}${data.place}${upper(daysLabel)}${upper(statusText)}${upper(sinceText)}${footer}${upper(kicker)}0123456789·`;

  const [nameData, bodyData] = await Promise.all([
    loadGoogleFont(nameF.google, nameF.weight, nameChars),
    loadGoogleFont(bodyF.google, bodyF.weight, bodyChars),
  ]);
  const fonts: FontData[] = [];
  if (nameData) fonts.push({ name: "Names", data: nameData, weight: 400, style: "normal" });
  if (bodyData) fonts.push({ name: "Body", data: bodyData, weight: 400, style: "normal" });
  const nameFamily = nameData ? "Names" : "serif";
  const bodyFamily = bodyData ? "Body" : "sans-serif";

  const background = s.bg2 ? `linear-gradient(160deg, ${s.bg} 0%, ${s.bg2} 100%)` : s.bg;
  const muted = rgba(s.text, 0.72);
  const W = size.width;
  const u = W / 100; // 1 % šírky (ako cqi v Poster.tsx)
  const wide = format === "og";
  const windowLayout = WINDOW_LAYOUTS.includes(s.layout);
  const photo = data.image;
  const bgPhoto = photo && (!windowLayout || format !== "story") && !(wide && photo) ? photo : null;
  const sidePhoto = wide && photo;

  const len = namesLine.length;
  const nameBase = wide ? (len > 18 ? 6.4 : 8) : format === "story" ? (len > 16 ? 11 : 13.5) : len > 16 ? 9 : 11;
  // Mená sa musia zmestiť do šírky (odhad šírky znaku ≈ 0,55 em).
  const avail = (wide ? (sidePhoto ? 0.58 * W : W) - 12 * u : W - 20 * u);
  const em = s.uppercase ? 0.72 : nameF.kind === "display" ? 0.64 : 0.55;
  const nameSize = Math.min(nameBase * u * s.nameScale * nameF.optical * (sidePhoto ? 0.8 : 1), avail / (Math.max(len, 4) * em));

  const frameStyle = (() => {
    const inset = (wide ? 2.4 : 4) * u;
    const base = { position: "absolute" as const, top: inset, left: inset, right: inset, bottom: inset, display: "flex" };
    switch (s.frame) {
      case "none":
        return null;
      case "double":
      case "inset":
      case "deco":
        // Satori nevie `border-style: double` — vnútorný rámik dokreslí `innerFrame`.
        return { ...base, border: `2px solid ${s.accent}` };
      case "rounded":
        return { ...base, border: `3px solid ${s.accent}`, borderRadius: 6 * u };
      case "dashed":
        return { ...base, border: `3px dashed ${s.accent}`, borderRadius: 2 * u };
      case "arch":
        return { ...base, border: `2px solid ${s.accent}`, borderRadius: `${40 * u}px ${40 * u}px ${2 * u}px ${2 * u}px` };
      default:
        return { ...base, border: `2px solid ${s.accent}` };
    }
  })();

  const innerInset = (wide ? 3.6 : 5.6) * u;
  const innerFrame =
    s.frame === "double" || s.frame === "inset" || s.frame === "deco"
      ? { position: "absolute" as const, top: innerInset, left: innerInset, right: innerInset, bottom: innerInset, display: "flex", border: `1px solid ${rgba(s.accent, 0.7)}` }
      : null;

  const window =
    photo && windowLayout && format === "story" ? (
      <div
        style={{
          display: "flex",
          width: s.layout === "top" ? 84 * u : 62 * u,
          height: s.layout === "circle" ? 62 * u : 74 * u,
          borderRadius:
            s.layout === "circle" ? "50%" : s.layout === "arch" ? `${31 * u}px ${31 * u}px ${2 * u}px ${2 * u}px` : 2 * u,
          overflow: "hidden",
          border: s.layout === "polaroid" ? `${2.4 * u}px solid #fffdf9` : `2px solid ${s.accent}`,
          marginBottom: 5 * u,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt="" width={84 * u} height={74 * u} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `50% ${s.focusY}%` }} />
      </div>
    ) : null;

  const content = (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        flex: 1,
        padding: wide ? `${4 * u}px ${5 * u}px` : `${10 * u}px ${9 * u}px`,
        color: s.text,
        fontFamily: bodyFamily,
      }}
    >
      {window}
      <div
        style={{
          display: "flex",
          fontFamily: std ? nameFamily : bodyFamily,
          fontSize: std ? (nameF.kind === "script" ? 6 : 4) * u * (wide ? 0.75 : 1) : (wide ? 1.6 : 2.6) * u,
          letterSpacing: std && nameF.kind === "script" ? 0 : (wide ? 0.5 : 0.9) * u,
          color: s.accent,
        }}
      >
        {kickerText}
      </div>
      <div
        style={{
          display: "flex",
          fontFamily: nameFamily,
          fontSize: nameSize,
          lineHeight: 1.1,
          marginTop: (wide ? 1.5 : 3) * u,
          color: s.text,
          textAlign: "center",
          justifyContent: "center",
          maxWidth: "100%",
        }}
      >
        {nameText}
      </div>
      <div style={{ display: "flex", width: (wide ? 14 : 26) * u, height: 2, background: s.accent, marginTop: (wide ? 2 : 4) * u, marginBottom: (wide ? 2 : 4) * u }} />
      {std ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: (wide ? 1.5 : 2.6) * u, letterSpacing: (wide ? 0.4 : 0.8) * u, color: muted }}>{upper(day)}</div>
          <div
            style={{
              display: "flex",
              fontFamily: nameF.kind === "script" ? bodyFamily : nameFamily,
              fontSize: Math.min((wide ? 5.4 : 9) * u, avail / (bigDate.length * 0.58)),
              color: s.accent,
              marginTop: (wide ? 0.8 : 1.5) * u,
              lineHeight: 1.1,
            }}
          >
            {bigDate}
          </div>
          {stdMeta && <div style={{ display: "flex", fontSize: (wide ? 1.7 : 3) * u, marginTop: (wide ? 1 : 2) * u, color: muted }}>{stdMeta}</div>}
        </div>
      ) : (
        <div style={{ display: "flex", fontSize: (wide ? 2.1 : 3.6) * u, letterSpacing: (wide ? 0.35 : 0.6) * u, color: s.text }}>{upper(dateText)}</div>
      )}
      {!std && data.place && (
        <div style={{ display: "flex", fontSize: (wide ? 1.7 : 3) * u, marginTop: (wide ? 0.8 : 1.5) * u, color: muted }}>{data.place}</div>
      )}
      {std ? null : phase === "before" ? (
        <div style={{ display: "flex", alignItems: "baseline", marginTop: (wide ? 3 : 7) * u }}>
          <div style={{ display: "flex", fontFamily: nameF.kind === "script" ? bodyFamily : nameFamily, fontSize: (wide ? 8 : 17) * u, lineHeight: 1, color: s.accent }}>
            {daysText}
          </div>
          <div style={{ display: "flex", fontSize: (wide ? 2.2 : 3.6) * u, letterSpacing: 0.5 * u, marginLeft: 2 * u, color: s.text }}>{upper(daysLabel)}</div>
        </div>
      ) : (
        <div style={{ display: "flex", fontFamily: nameFamily, fontSize: (wide ? 5 : 9) * u, color: s.accent, marginTop: (wide ? 3 : 6) * u }}>
          {statusText}
        </div>
      )}
      {!std && (
        <div style={{ display: "flex", fontSize: (wide ? 1.4 : 2.4) * u, letterSpacing: (wide ? 0.4 : 0.7) * u, color: muted, marginTop: (wide ? 1 : 2) * u }}>
          {phase === "before" ? upper(statusText) : upper(sinceText)}
        </div>
      )}
    </div>
  );

  const footerColor = rgba(bgPhoto ? (isDark(s.bg) ? "#ffffff" : s.text) : s.text, 0.6);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background, fontFamily: bodyFamily }}>
        {bgPhoto && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={bgPhoto}
            alt=""
            width={size.width}
            height={size.height}
            style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: `50% ${s.focusY}%` }}
          />
        )}
        {bgPhoto && (
          <div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, display: "flex", background: rgba(s.bg, Math.max(0.3, s.overlay)) }} />
        )}
        {frameStyle && <div style={frameStyle} />}
        {innerFrame && <div style={innerFrame} />}
        {sidePhoto && (
          <div style={{ display: "flex", width: "42%", height: "100%" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt="" width={504} height={630} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `50% ${s.focusY}%` }} />
          </div>
        )}
        {content}
        <div
          style={{
            position: "absolute",
            bottom: (wide ? 3.2 : 5.5) * u,
            left: sidePhoto ? "42%" : 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
            fontSize: (wide ? 1.3 : 2.2) * u,
            letterSpacing: 0.2 * u,
            color: footerColor,
          }}
        >
          {footer}
        </div>
      </div>
    ),
    { ...size, fonts: fonts.length ? fonts : undefined },
  );
}
