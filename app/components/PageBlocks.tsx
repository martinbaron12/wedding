import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import {
  blockAnchor,
  cssColor,
  isDarkBackground,
  isDarkBlock,
  type BlockStyle,
  type CardItem,
  type PageBlock,
  IMAGE_FRAME_STYLE,
  imageStyle,
  photoAspect,
  photosFilter,
  textLookStyle,
  type PhotosLook,
  type PageElement,
  type PageImage,
  type PhotoFrame,
} from "@/app/lib/page-blocks";

import Countdown from "./Countdown";
import Rich from "./RichText";

/**
 * Vykreslí bloky hlavnej stránky (app/lib/page-blocks.ts). Bez hookov a
 * serverových API — používa ho hlavná stránka aj živý náhľad v /editor.
 *
 * Triedy sú vypísané celé (nie skladané z kúskov), aby ich Tailwind našiel.
 */
export default function PageBlocks({
  blocks,
  selectedId,
}: {
  blocks: PageBlock[];
  /** Iba v editore: zvýraznený blok + `data-block-id` na výber kliknutím. */
  selectedId?: string | null;
}) {
  const visible = blocks.filter((b) => !b.hidden);
  return (
    <>
      {visible.map((block, i) => (
        <Block
          key={block.id}
          block={block}
          prevBackground={visible[i - 1]?.style.background}
          nextBackground={visible[i + 1]?.style.background}
          editor={selectedId !== undefined}
          selected={selectedId === block.id}
        />
      ))}
    </>
  );
}

/* ---------- blok ---------- */

const BG_CLASS: Record<string, string> = {
  white: "bg-white",
  "brand-50": "bg-brand-50",
  "brand-100": "bg-brand-100",
  "brand-200": "bg-brand-200",
  "brand-500": "bg-brand-500",
  "brand-800": "bg-brand-800",
  "brand-950": "bg-brand-950",
  gradient: "bg-gradient-to-br from-brand-200 via-brand-100 to-brand-50",
};

/** Farba pozadia ako CSS hodnota (pre vlnu susedného bloku). */
function backgroundColor(bg: string | undefined): string {
  if (!bg || bg === "white") return "#ffffff";
  if (bg.startsWith("#")) return bg;
  if (bg === "gradient") return "var(--color-brand-50)";
  return `var(--color-${bg})`;
}

const PADDING: Record<BlockStyle["padding"], string> = {
  sm: "py-10",
  md: "py-20",
  lg: "py-28",
  xl: "pt-24 pb-36 md:pt-36 md:pb-48",
};

const WIDTH: Record<BlockStyle["width"], string> = {
  narrow: "max-w-4xl",
  normal: "max-w-5xl",
  wide: "max-w-6xl",
  full: "max-w-none",
};

function Block({
  block,
  prevBackground,
  nextBackground,
  editor,
  selected,
}: {
  block: PageBlock;
  prevBackground?: string;
  nextBackground?: string;
  editor: boolean;
  selected: boolean;
}) {
  const { style } = block;
  const bgPhotos = style.photoLayout === "background" ? style.photos : [];
  const sidePhoto = style.photoLayout !== "background" ? style.photos[0] : undefined;
  // Na fotke s tmavým závojom → svetlý text.
  const dark = isDarkBlock(style);
  const custom = style.background.startsWith("#");
  // Vlna potrebuje miesto, aby neprekryla obsah.
  const wavePad = style.wave === "top" ? "pt-24" : "";
  const intro = style.animation === "intro";
  const elements = (
    <Elements elements={block.elements} dark={dark} align={style.align} intro={intro} />
  );

  return (
    <section
      id={blockAnchor(block)}
      data-block-id={editor ? block.id : undefined}
      className={`relative overflow-hidden ${style.width === "full" ? "" : "px-6"} ${custom ? "" : BG_CLASS[style.background]} ${PADDING[style.padding]} ${wavePad} ${
        dark ? "text-white" : ""
      } ${editor ? "cursor-pointer" : ""} ${selected ? "outline-4 -outline-offset-4 outline-dashed outline-brand-500" : ""}`}
      style={custom ? { backgroundColor: style.background } : undefined}
    >
      {bgPhotos.length > 0 && <BackgroundPhotos
          photos={bgPhotos}
          veil={style.photoVeil}
          opacity={style.photoVeilOpacity}
          blend={style.photoBlend}
        />}
      {style.blobs && <Blobs />}
      {style.wave === "top" && (
        <Wave className="rotate-180 top-0" color={backgroundColor(prevBackground)} />
      )}

      {sidePhoto ? (
        // Obsah a fotka vedľa seba (na mobile fotka pod obsahom).
        <div
          className={`relative mx-auto max-w-6xl grid gap-14 md:gap-16 items-center ${
            style.photoLayout === "left"
              ? "md:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]"
              : "md:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]"
          } ${style.animation === "reveal" ? "reveal" : ""}`}
        >
          <div className={style.align === "center" ? "text-center" : "text-left"}>{elements}</div>
          <div
            className={`${style.photoLayout === "left" ? "md:order-first" : ""} ${intro ? "animate-fade-up" : ""}`}
            style={intro ? { animationDelay: "0.3s" } : undefined}
          >
            <FramedPhoto photo={sidePhoto} frame={style.photoFrame} dark={dark} size="lg" />
          </div>
        </div>
      ) : (
        <div
          className={`relative mx-auto ${WIDTH[style.width]} ${
            style.align === "center" ? "text-center" : "text-left"
          } ${style.animation === "reveal" ? "reveal" : ""}`}
        >
          {elements}
        </div>
      )}

      {style.wave === "bottom" && <Wave className="bottom-0" color={backgroundColor(nextBackground)} />}
    </section>
  );
}

function Blobs() {
  return (
    <div className="absolute inset-0 pointer-events-none">
      <div className="animate-float-slow absolute -top-32 -left-24 w-[28rem] h-[28rem] rounded-full bg-brand-400/50 blur-3xl" />
      <div
        className="animate-float-slow absolute top-1/3 -right-32 w-[32rem] h-[32rem] rounded-full bg-brand-500/35 blur-3xl"
        style={{ animationDelay: "-5s" }}
      />
      <div
        className="animate-float-slow absolute -bottom-24 left-1/3 w-80 h-80 rounded-full bg-white/70 blur-3xl"
        style={{ animationDelay: "-9s" }}
      />
    </div>
  );
}

const BG_COLUMNS = ["", "md:grid-cols-2", "md:grid-cols-3", "md:grid-cols-4"];
/** Fotky vedľa seba sa na vnútorných okrajoch prelínajú (bez ostrého švu). */
const SEAM_MASK = [
  "md:[mask-image:linear-gradient(to_right,black_75%,transparent)]",
  "md:[mask-image:linear-gradient(to_right,transparent,black_25%,black_75%,transparent)]",
  "md:[mask-image:linear-gradient(to_right,transparent,black_25%)]",
];

/**
 * Fotky cez celý blok (vedľa seba, na mobile iba prvá) so závojom vo farbe
 * témy, aby bol text čitateľný. Svetlý závoj fotky stlmí a nechá tmavý text.
 */
function BackgroundPhotos({
  photos,
  veil,
  opacity,
  blend,
}: {
  photos: PageImage[];
  veil: string;
  opacity: number;
  blend: boolean;
}) {
  const shown = photos.slice(0, 4);
  // Pod svetlým závojom fotky aj stlmíme (slabší kontrast a farby).
  const muted = opacity > 0 && veil !== "black" && !isDarkBackground(veil);
  return (
    <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
      <div className={`grid h-full ${BG_COLUMNS[shown.length - 1]}`}>
        {shown.map((p, i) => (
          <div
            key={p.url}
            style={IMAGE_FRAME_STYLE}
            className={`${i > 0 ? "hidden md:block" : ""} ${
              blend && shown.length > 1 ? SEAM_MASK[i === 0 ? 0 : i === shown.length - 1 ? 2 : 1] : ""
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- súbory z Blobu sú už zmenšené */}
            <img
              src={p.url}
              alt=""
              style={imageStyle(p)}
              className={muted ? "contrast-[.8] saturate-[.6] brightness-110" : ""}
            />
          </div>
        ))}
      </div>
      {opacity > 0 && <div className="absolute inset-0" style={{ background: veilGradient(veil, opacity) }} />}
    </div>
  );
}

/** Závoj zhora nadol: v strede o niečo slabší, dole silnejší (prechod do ďalšieho bloku). */
function veilGradient(veil: string, opacity: number): string {
  const color = cssColor(veil);
  const stop = (factor: number) =>
    `color-mix(in srgb, ${color} ${Math.min(100, Math.round(opacity * factor))}%, transparent)`;
  return `linear-gradient(to bottom, ${stop(1)}, ${stop(0.8)}, ${stop(1.15)})`;
}

const FRAME_ROTATION = ["-rotate-3", "rotate-2", "-rotate-1", "rotate-3", "-rotate-2", "rotate-1"];

/**
 * Fotka v ráme s výrezom z editora. `lg` = vedľa obsahu bloku, `sm` = v
 * koláži. Do koláže stačí náhľad (640 px), väčšiu verziu si prehliadač
 * vezme podľa `sizes` (pri priblížení radšej väčšiu).
 */
function FramedPhoto({
  photo,
  frame,
  dark,
  size,
  index = 0,
}: {
  photo: PageImage;
  frame: PhotoFrame;
  dark: boolean;
  size: "lg" | "sm";
  index?: number;
}) {
  const base = size === "lg" ? 26 : 15;
  const scale = Math.max(1, photo.zoom);
  const sizes = `(min-width: 768px) ${Math.round(base * scale)}rem, ${Math.round((size === "lg" ? 90 : 45) * scale)}vw`;
  /** Rám s orezom, v ňom fotka s výrezom. */
  const img = (frameClass: string, imgClass = "", frameStyle?: CSSProperties) => (
    <div style={{ ...IMAGE_FRAME_STYLE, ...frameStyle }} className={`isolate ${frameClass}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- súbory z Blobu sú už zmenšené */}
      <img
        src={photo.thumbUrl}
        srcSet={photo.thumbUrl === photo.url ? undefined : `${photo.thumbUrl} 640w, ${photo.url} 2560w`}
        sizes={sizes}
        alt=""
        loading="lazy"
        style={imageStyle(photo)}
        className={imgClass}
      />
    </div>
  );
  const outer = size === "lg" ? "max-w-xs md:max-w-none mx-auto" : "";

  switch (frame) {
    case "plain":
      // Obyčajná fotka vo vlastnom pomere strán, bez rámu.
      return (
        <div className={outer}>
          {img("w-full", "", { aspectRatio: photo.width && photo.height ? photo.width / photo.height : 4 / 5 })}
        </div>
      );
    case "soft":
      // Bez rámu, slabší kontrast a okraje sa strácajú do pozadia bloku.
      return (
        <div className={outer}>
          {img(
            "w-full aspect-[4/5] [mask-image:linear-gradient(to_right,transparent,black_18%,black_82%,transparent),linear-gradient(to_bottom,transparent,black_15%,black_85%,transparent)] [mask-composite:intersect]",
            "opacity-90 contrast-[.85] saturate-[.7] brightness-105",
          )}
        </div>
      );
    case "arch":
      return (
        <div className={`relative ${outer}`}>
          <span
            aria-hidden="true"
            className={`absolute inset-0 translate-x-3 translate-y-3 md:translate-x-4 md:translate-y-4 rounded-t-full rounded-b-[2rem] border-2 ${
              dark ? "border-white/40" : "border-brand-300"
            }`}
          />
          {img("w-full aspect-[3/4] rounded-t-full rounded-b-[2rem] shadow-xl shadow-brand-900/20")}
        </div>
      );
    case "rounded":
      return (
        <div className={outer}>
          {img(
            `w-full aspect-[4/5] rounded-[2rem] shadow-xl shadow-brand-900/20 ring-8 ${
              dark ? "ring-white/15" : "ring-white"
            }`,
          )}
        </div>
      );
    case "polaroid":
      return (
        <div className={outer}>
          <div
            className={`bg-white p-3 pb-10 md:pb-14 rounded-sm shadow-xl shadow-brand-900/25 transition-transform duration-500 hover:rotate-0 hover:scale-[1.03] ${
              FRAME_ROTATION[index % FRAME_ROTATION.length]
            }`}
          >
            {img("w-full aspect-[4/5]")}
          </div>
        </div>
      );
  }
}

/** Vlnitý prechod do susedného bloku. */
function Wave({ className, color }: { className: string; color: string }) {
  return (
    <svg
      viewBox="0 0 1440 80"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`absolute left-0 w-full h-12 md:h-20 ${className}`}
      style={{ color }}
    >
      <path fill="currentColor" d="M0,48 C240,88 480,8 720,32 C960,56 1200,80 1440,40 L1440,80 L0,80 Z" />
    </svg>
  );
}

/* ---------- prvky ---------- */

function Elements({
  elements,
  dark,
  align,
  intro,
}: {
  elements: PageElement[];
  dark: boolean;
  align: BlockStyle["align"];
  intro: boolean;
}) {
  // Tlačidlá idúce za sebou dáme do jedného riadku.
  const groups: PageElement[][] = [];
  for (const e of elements) {
    const last = groups[groups.length - 1];
    if (e.type === "button" && last?.[0].type === "button") last.push(e);
    else groups.push([e]);
  }

  return (
    <>
      {groups.map((group, i) => {
        const anim = intro
          ? { className: "animate-fade-up", style: { animationDelay: `${i * 0.15}s` } as CSSProperties }
          : { className: "", style: undefined };
        const first = group[0];
        return (
          <div key={first.id} className={anim.className} style={anim.style}>
            {first.type === "button" ? (
              <div
                className={`flex flex-wrap gap-3 mt-8 ${align === "center" ? "justify-center" : ""}`}
              >
                {group.map((b) => (
                  <ElementView key={b.id} element={b} dark={dark} align={align} />
                ))}
              </div>
            ) : (
              <ElementView element={first} dark={dark} align={align} />
            )}
          </div>
        );
      })}
    </>
  );
}

function ElementView({
  element: e,
  dark,
  align,
}: {
  element: PageElement;
  dark: boolean;
  align: BlockStyle["align"];
}) {
  const center = align === "center";
  switch (e.type) {
    case "eyebrow":
      return (
        <p
          className={`uppercase tracking-[0.35em] text-xs md:text-sm font-semibold mb-3 mt-2 ${
            dark ? "text-brand-200" : "text-brand-500"
          }`}
          style={textLookStyle(e)}
        >
          <Scaled scale={e.scale}>{e.text}</Scaled>
        </p>
      );

    case "heading": {
      const size = {
        xl: "text-6xl md:text-8xl leading-tight",
        lg: "text-5xl md:text-6xl",
        md: "text-3xl md:text-4xl mt-6",
        sm: "text-2xl mt-4",
      }[e.size];
      const color = dark ? "text-white" : e.size === "xl" ? "text-brand-950" : e.size === "md" ? "text-brand-700" : "text-brand-900";
      const Tag = e.size === "xl" ? "h1" : e.size === "lg" ? "h2" : "h3";
      return (
        <Tag className={`font-serif ${size} ${color}`} style={textLookStyle(e)}>
          <Scaled scale={e.scale}>
            <Rich text={e.text} dark={dark} />
          </Scaled>
        </Tag>
      );
    }

    case "ornament":
      return (
        <div className={`flex items-center gap-3 mt-4 mb-12 ${center ? "justify-center" : ""}`}>
          <span className={`h-0.5 w-12 rounded-full bg-gradient-to-r from-transparent ${dark ? "to-white/70" : "to-brand-400"}`} />
          <span className={`text-lg ${dark ? "text-white" : "text-brand-500"}`}>✦</span>
          <span className={`h-0.5 w-12 rounded-full bg-gradient-to-l from-transparent ${dark ? "to-white/70" : "to-brand-400"}`} />
        </div>
      );

    case "text": {
      const size = { lg: "text-lg md:text-xl", md: "text-base md:text-lg", sm: "text-sm" }[e.size];
      return (
        <p
          className={`${size} leading-relaxed whitespace-pre-line mt-4 ${center ? "max-w-2xl mx-auto" : "max-w-3xl"} ${
            dark ? "text-white/85" : "text-slate-700"
          }`}
          style={textLookStyle(e)}
        >
          <Scaled scale={e.scale}>
            <Rich text={e.text} dark={dark} />
          </Scaled>
        </p>
      );
    }

    case "date":
      return (
        <div
          className={`flex items-center gap-6 my-8 md:my-10 ${center ? "justify-center" : ""} ${
            dark ? "text-white" : "text-brand-800"
          }`}
        >
          <span className={`h-px w-16 ${dark ? "bg-white/60" : "bg-brand-500/60"}`} />
          <span className="font-serif text-2xl md:text-3xl">{e.text}</span>
          <span className={`h-px w-16 ${dark ? "bg-white/60" : "bg-brand-500/60"}`} />
        </div>
      );

    case "badge":
      return (
        <p
          className={`inline-block mt-4 px-5 py-1.5 rounded-full font-medium ${
            dark ? "bg-white/15 text-white" : "bg-brand-100 text-brand-800"
          }`}
        >
          {e.text}
        </p>
      );

    case "button": {
      const cls =
        e.variant === "primary"
          ? "bg-brand-600 text-white shadow-lg shadow-brand-600/30 hover:bg-brand-700 hover:shadow-xl active:scale-95"
          : "bg-white/70 backdrop-blur border border-white text-brand-800 hover:bg-white";
      const className = `inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm font-semibold uppercase tracking-widest hover:-translate-y-0.5 transition-all ${cls}`;
      if (!e.href) return <span className={className}>{e.text}</span>;
      if (/^https?:\/\//i.test(e.href)) {
        return (
          <a href={e.href} target="_blank" rel="noopener noreferrer" className={className}>
            {e.text}
          </a>
        );
      }
      if (e.href.startsWith("/")) {
        return (
          <Link href={e.href} className={className}>
            {e.text}
          </Link>
        );
      }
      return (
        <a href={e.href} className={className}>
          {e.text}
        </a>
      );
    }

    case "list":
      return (
        <ul className={`mt-4 space-y-2 ${center ? "inline-block text-left" : ""} ${dark ? "text-white/85" : "text-slate-700"}`}>
          {e.items.map((item, i) => (
            <li key={i} className="flex gap-2">
              <span className={dark ? "text-white" : "text-brand-500"}>•</span>
              <span>
                <Rich text={item} dark={dark} />
              </span>
            </li>
          ))}
        </ul>
      );

    case "countdown":
      // Svadba je na Slovensku — čas bez zóny berieme ako letný čas (CEST).
      return e.target ? (
        <Countdown target={/[+-]\d\d:\d\d$|Z$/.test(e.target) ? e.target : `${e.target}:00+02:00`} />
      ) : null;

    case "schedule":
      return (
        <div className={`grid gap-10 text-left ${e.days.length > 1 ? "md:grid-cols-2" : "max-w-xl mx-auto"}`}>
          {e.days.map((day, i) => (
            <div key={i} className="self-start p-6 sm:p-8 rounded-3xl bg-white/80 shadow-sm shadow-brand-500/10">
              <h3 className="font-serif text-3xl text-brand-900 mb-6 pb-3 border-b-2 border-brand-200">{day.day}</h3>
              <ol className="relative border-l-2 border-dashed border-brand-300 ml-3 space-y-6">
                {day.items.map((item, j) => (
                  <li key={j} className="group pl-7 relative">
                    <span className="absolute -left-[9px] top-1.5 w-4 h-4 rounded-full bg-brand-500 ring-4 ring-white group-hover:scale-125 group-hover:bg-brand-600 transition-transform" />
                    <span className="inline-block px-3 py-0.5 rounded-full bg-brand-500 text-white text-sm font-semibold tracking-wide">
                      {item.time}
                    </span>
                    <h4 className="text-lg font-semibold text-slate-800 mt-1.5">{item.title}</h4>
                    {item.desc && <p className="text-slate-600">{item.desc}</p>}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      );

    case "cards": {
      const cols = { 1: "max-w-2xl mx-auto", 2: "md:grid-cols-2", 3: "md:grid-cols-3" }[e.columns];
      return (
        <div className={`grid gap-6 items-start text-left ${cols}`}>
          {e.items.map((card, i) => (
            <Card key={i} card={card} />
          ))}
        </div>
      );
    }

    case "swatches":
      return (
        <div className={`flex gap-4 flex-wrap mt-2 ${center ? "justify-center" : ""}`}>
          {e.items.map((sw, i) => (
            <div key={i} className="group text-center">
              <div
                className="w-16 h-16 md:w-20 md:h-20 rounded-full shadow-md ring-4 ring-white group-hover:-translate-y-1 group-hover:shadow-lg transition-all"
                style={{ background: sw.color.startsWith("#") ? sw.color : `var(--color-${sw.color})` }}
              />
              <p className={`text-xs mt-2 ${dark ? "text-white/80" : "text-slate-600"}`}>{sw.name}</p>
            </div>
          ))}
        </div>
      );

    case "image":
      return e.url ? (
        // Obrázky sú z ľubovoľnej adresy, ktorú zadá admin — next/image by
        // vyžadoval povolené domény v konfigurácii.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={e.url} alt={e.alt} className="mt-6 mx-auto rounded-3xl shadow-lg max-h-[32rem] object-cover" />
      ) : null;

    case "photos":
      return e.images.length > 0 ? <PhotosView look={e} images={e.images} /> : null;

    case "spacer":
      return <div className={{ sm: "h-6", md: "h-12", lg: "h-24" }[e.size]} />;
  }
}

/* ---------- prvok „Fotky" ---------- */

/**
 * Fotky podľa nastavení prvku. Stĺpce a medzera idú cez CSS premenné
 * (`--c` mobil, `--cm` počítač, `--gap`), aby stačili pevné triedy.
 */
function PhotosView({ look, images }: { look: PhotosLook; images: PageImage[] }) {
  const vars = {
    "--c": Math.min(look.columns, 2),
    "--cm": look.columns,
    "--gap": `${look.gap}px`,
    "--h": `${look.height}px`,
  } as CSSProperties;
  const item = (p: PageImage, i: number) => <PhotoItem photo={p} look={look} index={i} />;

  switch (look.layout) {
    case "grid":
      return (
        <div
          style={vars}
          className="my-8 grid items-center gap-[var(--gap)] grid-cols-[repeat(var(--c),minmax(0,1fr))] md:grid-cols-[repeat(var(--cm),minmax(0,1fr))]"
        >
          {images.map((p, i) => (
            <div key={p.url}>{item(p, i)}</div>
          ))}
        </div>
      );
    case "masonry":
      return (
        <div style={vars} className="my-8 gap-[var(--gap)] columns-[var(--c)] md:columns-[var(--cm)]">
          {images.map((p, i) => (
            <div key={p.url} className="break-inside-avoid mb-[var(--gap)]">
              {item(p, i)}
            </div>
          ))}
        </div>
      );
    case "collage":
      // Medzera tu znamená, o koľko sa fotky prekrývajú.
      return (
        <div style={vars} className="my-10 flex flex-wrap justify-center items-center gap-y-6 px-[calc(var(--gap)/2)]">
          {images.map((p, i) => (
            <div
              key={p.url}
              className={`relative hover:z-10 -mx-[calc(var(--gap)/2)] w-[calc(100%/var(--c))] md:w-[calc(100%/var(--cm))] transition-transform duration-500 hover:rotate-0 hover:scale-[1.03] ${
                FRAME_ROTATION[i % FRAME_ROTATION.length]
              }`}
            >
              {item(p, i)}
            </div>
          ))}
        </div>
      );
    case "carousel":
      return (
        <div
          style={vars}
          className="my-8 flex items-center overflow-x-auto snap-x snap-mandatory gap-[var(--gap)] pb-4 [scrollbar-width:thin]"
        >
          {images.map((p, i) => (
            <div
              key={p.url}
              className="shrink-0 snap-start w-[80%] md:w-[calc((100%_-_(var(--cm)_-_1)_*_var(--gap))_/_var(--cm))]"
            >
              {item(p, i)}
            </div>
          ))}
        </div>
      );
  }
}

function PhotoItem({ photo, look, index }: { photo: PageImage; look: PhotosLook; index: number }) {
  const radius =
    look.frame === "circle"
      ? "50%"
      : look.frame === "arch"
        ? `9999px 9999px ${look.radius}px ${look.radius}px`
        : look.frame === "polaroid"
          ? "0"
          : `${look.radius}px`;
  // Prechod do pozadia: okraje sa strácajú (pri kruhu dookola).
  const f = look.fade;
  const fade: CSSProperties =
    f === 0
      ? {}
      : look.frame === "circle"
        ? { maskImage: `radial-gradient(closest-side, black ${100 - 2 * f}%, transparent)` }
        : {
            maskImage: `linear-gradient(to right, transparent, black ${f}%, black ${100 - f}%, transparent), linear-gradient(to bottom, transparent, black ${f}%, black ${100 - f}%, transparent)`,
            maskComposite: "intersect",
          };
  const border: CSSProperties =
    look.border > 0 && look.frame !== "polaroid"
      ? { border: `${look.border}px solid ${cssColor(look.borderColor)}` }
      : {};
  const scale = Math.max(1, photo.zoom);
  // Pevná výška (mozaika ostáva v pôvodných tvaroch); kruh si drží štvorec.
  const fixedHeight = look.height > 0 && look.layout !== "masonry";
  const size = !fixedHeight
    ? "w-full"
    : look.frame === "circle"
      ? "h-[calc(var(--h)*0.6)] md:h-[var(--h)] mx-auto max-w-full"
      : "w-full h-[calc(var(--h)*0.6)] md:h-[var(--h)]";
  const frame = (
    <div
      style={{ ...IMAGE_FRAME_STYLE, aspectRatio: photoAspect(look, photo), borderRadius: radius, ...border, ...fade }}
      className={`isolate ${size} ${look.shadow && look.frame !== "polaroid" ? "shadow-xl shadow-brand-900/20" : ""}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- súbory z Blobu sú už zmenšené */}
      <img
        src={photo.thumbUrl}
        srcSet={photo.thumbUrl === photo.url ? undefined : `${photo.thumbUrl} 640w, ${photo.url} 2560w`}
        sizes={`(min-width: 768px) ${Math.round((100 / look.columns) * scale)}vw, ${Math.round((100 / Math.min(look.columns, 2)) * scale)}vw`}
        alt=""
        loading={index < 3 ? undefined : "lazy"}
        style={{ ...imageStyle(photo), filter: photosFilter(look) }}
      />
    </div>
  );
  if (look.frame !== "polaroid") return frame;
  return (
    <div
      className={`bg-white p-[5%] pb-[18%] rounded-sm ${look.shadow ? "shadow-xl shadow-brand-900/25" : "shadow-sm"}`}
      style={look.border > 0 ? { border: `${look.border}px solid ${cssColor(look.borderColor)}` } : undefined}
    >
      {frame}
    </div>
  );
}

/**
 * Vlastná veľkosť textu v % — relatívne k veľkosti z tried (`em`), takže
 * ostáva rozdiel medzi mobilom a počítačom.
 */
function Scaled({ scale = 100, children }: { scale?: number; children: ReactNode }) {
  if (scale === 100) return <>{children}</>;
  return <span style={{ fontSize: `${scale / 100}em` }}>{children}</span>;
}

function Card({ card }: { card: CardItem }) {
  switch (card.variant) {
    case "filled":
      return (
        <div className="p-8 rounded-3xl bg-brand-500 text-white shadow-lg shadow-brand-500/25">
          {card.title && <h3 className="font-serif text-3xl mb-3">{card.title}</h3>}
          <p className="text-white/90 leading-relaxed whitespace-pre-line">
            <Rich text={card.text} dark />
          </p>
          {card.note && <p className="text-sm text-white/80 italic mt-3">{card.note}</p>}
        </div>
      );
    case "dashed":
      return (
        <div className="p-8 rounded-3xl bg-brand-50 border-2 border-dashed border-brand-200">
          {card.title && <h3 className="font-serif text-3xl text-brand-800 mb-3">{card.title}</h3>}
          <p className="text-slate-700 leading-loose whitespace-pre-line">
            <Rich text={card.text} dark={false} />
          </p>
          {card.note && <p className="text-sm text-brand-600 italic mt-3">{card.note}</p>}
        </div>
      );
    case "plain":
      return (
        <div className="p-6 sm:p-8 rounded-3xl bg-white/80 shadow-sm shadow-brand-500/10">
          {card.title && <h3 className="font-serif text-2xl text-brand-800 mb-2">{card.title}</h3>}
          <p className="text-slate-700 whitespace-pre-line">
            <Rich text={card.text} dark={false} />
          </p>
          {card.note && <p className="text-sm text-brand-600 italic mt-3">{card.note}</p>}
        </div>
      );
    case "accent":
      return (
        <div className="relative overflow-hidden p-6 pt-8 rounded-3xl bg-white shadow-sm shadow-brand-500/10 hover:-translate-y-1 hover:shadow-lg transition-all">
          <span className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-brand-400 to-brand-500" />
          {card.title && <h3 className="font-serif text-2xl text-brand-800 mb-2">{card.title}</h3>}
          <p className="text-slate-700 mb-3 whitespace-pre-line">
            <Rich text={card.text} dark={false} />
          </p>
          {card.note && <p className="text-sm text-brand-600 italic">{card.note}</p>}
        </div>
      );
  }
}
