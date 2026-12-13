import Link from "next/link";
import { Fragment, type CSSProperties, type ReactNode } from "react";

import {
  blockAnchor,
  coverFactor,
  photoSrcSet,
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
  responsiveImageStyle,
  RESPONSIVE_CROP_CLASS,
  type BlockPhoto,
  type BlockPhotoLayout,
  type PageImage,
  type PhotoFrame,
  type Visibility,
  VISIBILITY_CLASS,
} from "@/app/lib/page-blocks";

import Countdown from "./Countdown";
import { GiftPictogram } from "./GiftIcon";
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
  none: "",
  sm: "py-10",
  md: "py-20",
  lg: "py-28",
  xl: "pt-24 pb-36 md:pt-36 md:pb-48",
};

/** Iné odsadenie na mobile: mobilné triedy + počítačové s `md:`. */
const PADDING_MOBILE: Record<BlockStyle["padding"], string> = {
  none: "py-0",
  sm: "py-10",
  md: "py-20",
  lg: "py-28",
  xl: "pt-24 pb-36",
};
const PADDING_DESKTOP: Record<BlockStyle["padding"], string> = {
  none: "md:py-0",
  sm: "md:py-10",
  md: "md:py-20",
  lg: "md:py-28",
  xl: "md:pt-36 md:pb-48",
};

function paddingClass(style: BlockStyle): string {
  const wave = style.wave === "top";
  if (!style.mobilePadding || style.mobilePadding === style.padding) return `${PADDING[style.padding]} ${wave ? "pt-24" : ""}`;
  return `${PADDING_MOBILE[style.mobilePadding]} ${PADDING_DESKTOP[style.padding]} ${wave ? "pt-24 md:pt-24" : ""}`;
}

/** V editore sa skryté veci neskrývajú, iba sa označia (náhľad je vždy „počítač"). */
function VisibilityTag({ show }: { show: Visibility }) {
  if (show === "all") return null;
  return (
    <span className="absolute -top-3 right-0 z-20 rounded-full bg-slate-900/75 px-2 py-0.5 text-[10px] font-semibold normal-case tracking-normal text-white pointer-events-none">
      {show === "desktop" ? "📵 skryté na mobile" : "📱 iba na mobile"}
    </span>
  );
}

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
  const bgPhotos = style.photos.filter((p) => p.layout === "background");
  // Index = poradie vo `style.photos` (pre ťahanie v editore).
  const at = (...layouts: BlockPhotoLayout[]) =>
    style.photos.flatMap((photo, index) => (layouts.includes(photo.layout) ? [{ photo, index }] : []));
  const leftPhotos = at("left", "left-center");
  const rightPhotos = at("right", "right-center");
  const topPhotos = at("top");
  const bottomPhotos = at("bottom");
  const hasSide = leftPhotos.length > 0 || rightPhotos.length > 0;
  // Aspoň jedna „text ostane v strede" → symetrické bočné pruhy 1 : 2 : 1.
  const centered = style.photos.some((p) => p.layout === "left-center" || p.layout === "right-center");
  const hasLeftCol = centered || leftPhotos.length > 0;
  const draggable = editor && selected;
  // Na fotke s tmavým závojom → svetlý text.
  const dark = isDarkBlock(style);
  const custom = style.background.startsWith("#");
  const intro = style.animation === "intro";
  // Vynáranie pri scrollovaní (ScrollReveal.tsx) — v editore nie, tam má byť všetko vidieť hneď.
  const reveal = style.animation === "reveal" && !editor;
  const elements = (
    <Elements
      elements={block.elements}
      dark={dark}
      align={style.align}
      intro={intro}
      reveal={reveal}
      canBleed={!hasSide}
      editor={editor}
    />
  );

  return (
    <section
      id={blockAnchor(block)}
      data-block-id={editor ? block.id : undefined}
      className={`relative overflow-hidden ${style.width === "full" ? "" : "px-6"} ${custom ? "" : BG_CLASS[style.background]} ${paddingClass(style)} ${
        dark ? "text-white" : ""
      } ${editor ? (style.show === "mobile" ? "opacity-60" : "") : VISIBILITY_CLASS[style.show]} ${editor ? "cursor-pointer" : ""} ${selected ? "outline-4 -outline-offset-4 outline-dashed outline-brand-500" : ""}`}
      // Kontajner pre `cqw` — prvok „Fotky" cez celú šírku bloku (aj v užšom náhľade editora).
      style={
        {
          backgroundColor: custom ? style.background : undefined,
          containerType: "inline-size",
          "--side-pad": style.width === "full" ? "0px" : "1.5rem",
        } as CSSProperties
      }
    >
      {bgPhotos.length > 0 && (
        <BackgroundPhotos
          photos={bgPhotos}
          veil={style.photoVeil}
          opacity={style.photoVeilOpacity}
          blend={style.photoBlend}
        />
      )}
      {editor && <VisibilityTag show={style.show} />}
      {style.blobs && <Blobs />}
      {style.wave === "top" && (
        <Wave className="rotate-180 top-0" color={backgroundColor(prevBackground)} />
      )}

      {hasSide ? (
        // Obsah a fotky v bočných stĺpcoch (na mobile fotky pod obsahom).
        <div
          className={`relative mx-auto ${centered ? "max-w-7xl md:gap-10" : "max-w-6xl md:gap-16"} grid gap-14 items-center md:grid-cols-[var(--cols)]`}
          style={{ "--cols": gridColumns(centered, leftPhotos, rightPhotos) } as CSSProperties}
        >
          <div
            className={`md:row-start-1 ${hasLeftCol ? "md:col-start-2" : "md:col-start-1"} ${
              style.align === "center" ? "text-center" : "text-left"
            }`}
          >
            <PhotoRow photos={topPhotos} where="top" {...{ block, dark, draggable, reveal }} />
            {elements}
            <PhotoRow photos={bottomPhotos} where="bottom" {...{ block, dark, draggable, reveal }} />
          </div>
          {leftPhotos.length > 0 && (
            <SidePhotos photos={leftPhotos} where="left" intro={intro} {...{ block, dark, draggable, reveal }} />
          )}
          {rightPhotos.length > 0 && (
            <SidePhotos
              photos={rightPhotos}
              where={hasLeftCol ? "right-3" : "right-2"}
              intro={intro}
              {...{ block, dark, draggable, reveal }}
            />
          )}
        </div>
      ) : (
        <div
          className={`relative mx-auto ${WIDTH[style.width]} ${
            style.align === "center" ? "text-center" : "text-left"
          }`}
        >
          <PhotoRow photos={topPhotos} where="top" {...{ block, dark, draggable, reveal }} />
          {elements}
          <PhotoRow photos={bottomPhotos} where="bottom" intro={intro} {...{ block, dark, draggable, reveal }} />
        </div>
      )}

      {style.wave === "bottom" && <Wave className="bottom-0" color={backgroundColor(nextBackground)} />}
    </section>
  );
}

type PlacedPhoto = { photo: BlockPhoto; index: number };

/** Šírka fotky bloku na počítači v rem. */
const photoRem = (p: BlockPhoto) => (26 * p.size) / 100;

/** Stĺpce mriežky: bočné pruhy podľa najväčšej fotky v nich, alebo 1 : 2 : 1. */
function gridColumns(centered: boolean, left: PlacedPhoto[], right: PlacedPhoto[]): string {
  if (centered) return "minmax(0,1fr) minmax(0,2fr) minmax(0,1fr)";
  const col = (list: PlacedPhoto[]) => `minmax(0,${Math.max(...list.map((x) => photoRem(x.photo)))}rem)`;
  return [left.length > 0 && col(left), "minmax(0,1fr)", right.length > 0 && col(right)].filter(Boolean).join(" ");
}

/** Všetky fotky skupiny sú iba na počítač → na mobile skryť aj obal (inak ostane prázdna medzera). */
const desktopOnly = (photos: PlacedPhoto[]) => photos.every((x) => !x.photo.mobile);

type PhotoProps = { block: PageBlock; dark: boolean; draggable: boolean; reveal: boolean };

/** Ako sa fotka vynorí pri scrollovaní (CSS v globals.css, `[data-reveal]`). */
type RevealKind = "up" | "zoom" | "left" | "right";

/** Fotky v bočnom stĺpci pod sebou, prisunuté k textu. */
function SidePhotos({
  photos,
  where,
  intro,
  ...rest
}: PhotoProps & { photos: PlacedPhoto[]; where: "left" | "right-2" | "right-3"; intro: boolean }) {
  const col = { left: "md:col-start-1", "right-2": "md:col-start-2", "right-3": "md:col-start-3" }[where];
  return (
    <div
      className={`md:row-start-1 ${col} ${desktopOnly(photos) ? "hidden md:flex" : "flex"} flex-col gap-10 ${
        where === "left" ? "md:items-end" : "md:items-start"
      } items-center ${intro ? "animate-fade-up" : ""}`}
      style={intro ? { animationDelay: "0.3s" } : undefined}
    >
      {photos.map(({ photo, index }, i) => (
        <MovablePhoto
          key={photo.url}
          photo={photo}
          index={index}
          className="w-full"
          revealAs={where === "left" ? "left" : "right"}
          revealIndex={i + 1}
          {...rest}
        />
      ))}
    </div>
  );
}

/** Fotky nad / pod obsahom vedľa seba. */
function PhotoRow({
  photos,
  where,
  intro = false,
  ...rest
}: PhotoProps & { photos: PlacedPhoto[]; where: "top" | "bottom"; intro?: boolean }) {
  if (photos.length === 0) return null;
  const center = rest.block.style.align === "center";
  return (
    <div
      className={`${desktopOnly(photos) ? "hidden md:flex" : "flex"} flex-wrap items-center gap-8 ${center ? "justify-center" : ""} ${
        where === "top" ? "mb-10 md:mb-14" : "mt-10 md:mt-14"
      } ${intro ? "animate-fade-up" : ""}`}
      style={intro ? { animationDelay: "0.3s" } : undefined}
    >
      {photos.map(({ photo, index }, i) => (
        <MovablePhoto key={photo.url} photo={photo} index={index} className="w-full" revealAs="zoom" revealIndex={i} {...rest} />
      ))}
    </div>
  );
}

/**
 * Fotka bloku s vlastnou veľkosťou a ručným posunom (posun iba na počítači).
 * V editore ju pri vybranom bloku možno ťahať — `data-photo-drag`
 * („blok:index") spracuje náhľad v PageEditor.
 */
function MovablePhoto({
  block,
  photo,
  index,
  dark,
  draggable,
  className,
  reveal,
  revealAs,
  revealIndex,
}: PhotoProps & { photo: BlockPhoto; index: number; className: string; revealAs: RevealKind; revealIndex: number }) {
  return (
    <div
      data-photo-drag={draggable ? `${block.id}:${index}` : undefined}
      data-reveal={reveal ? revealAs : undefined}
      title={draggable ? "Ťahaním posunieš fotku" : undefined}
      style={
        {
          "--photo-w": `${photoRem(photo)}rem`,
          "--photo-mw": `${(20 * photo.size) / 100}rem`,
          "--photo-x": `${photo.offsetX}px`,
          "--photo-y": `${photo.offsetY}px`,
          rotate: photo.rotate ? `${photo.rotate}deg` : undefined,
          "--ri": reveal ? revealIndex : undefined,
        } as CSSProperties
      }
      className={`relative max-w-[var(--photo-w)] md:translate-x-[var(--photo-x)] md:translate-y-[var(--photo-y)] ${
        photo.mobile ? "" : "hidden md:block"
      } ${className} ${
        draggable ? "cursor-move touch-none select-none outline-2 outline-dashed outline-offset-4 outline-brand-400/70" : ""
      }`}
    >
      <FramedPhoto
        photo={photo}
        frame={photo.frame}
        dark={dark}
        size="lg"
        sizeScale={photo.size / 100}
        veil={photo.veilOpacity > 0 ? { color: photo.veil, opacity: photo.veilOpacity } : undefined}
      />
    </div>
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
  photos: BlockPhoto[];
  veil: string;
  opacity: number;
  blend: boolean;
}) {
  const shown = photos.slice(0, 4);
  // Na mobile iba prvá fotka, ktorá sa tam má zobraziť (žiadna → ani závoj).
  const mobileIndex = shown.findIndex((p) => p.mobile);
  // Pod svetlým závojom fotky aj stlmíme (slabší kontrast a farby).
  const muted = opacity > 0 && veil !== "black" && !isDarkBackground(veil);
  return (
    <div className={`absolute inset-0 pointer-events-none ${mobileIndex < 0 ? "hidden md:block" : ""}`} aria-hidden="true">
      <div className={`grid h-full ${BG_COLUMNS[shown.length - 1]}`}>
        {shown.map((p, i) => (
          <div
            key={p.url}
            style={IMAGE_FRAME_STYLE}
            className={`${i !== mobileIndex ? "hidden md:block" : ""} ${
              blend && shown.length > 1 ? SEAM_MASK[i === 0 ? 0 : i === shown.length - 1 ? 2 : 1] : ""
            }`}
          >
            {/* Oddialená fotka nepokryje celý blok → voľné miesto vyplní tá istá fotka rozmazaná. */}
            {(p.zoom < 1 || (p.mobileCrop && p.mobileCrop.zoom < 1)) && (
              // eslint-disable-next-line @next/next/no-img-element -- rozmazané pozadie, stačí náhľad
              <img
                src={p.thumbUrl}
                alt=""
                className={`absolute inset-0 w-full h-full max-w-none object-cover blur-2xl scale-110 ${
                  muted ? "contrast-[.8] saturate-[.6] brightness-110" : ""
                }`}
              />
            )}
            {/* eslint-disable-next-line @next/next/no-img-element -- súbory z Blobu sú už zmenšené */}
            <img
              src={p.url}
              alt=""
              style={p.mobileCrop ? responsiveImageStyle(p, p.mobileCrop) : imageStyle(p)}
              className={`${p.mobileCrop ? RESPONSIVE_CROP_CLASS : ""} ${muted ? "contrast-[.8] saturate-[.6] brightness-110" : ""}`}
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
  sizeScale = 1,
  veil,
}: {
  photo: PageImage;
  frame: PhotoFrame;
  dark: boolean;
  size: "lg" | "sm";
  /** Celková veľkosť fotky (1 = predvolená). */
  sizeScale?: number;
  /** Závoj cez fotku (farba + sila v %). */
  veil?: { color: string; opacity: number };
}) {
  // Pod svetlým závojom fotku aj stlmíme — rovnako ako fotky bloku na pozadí.
  const veilMute = veil && veil.color !== "black" && !isDarkBackground(veil.color);
  const base = size === "lg" ? 26 : 15;
  // Pomer strán rámu podľa tvaru (viď `img(...)` nižšie) — fotka v ňom môže byť orezaná.
  const frameAspect =
    frame === "plain" ? (photo.width && photo.height ? photo.width / photo.height : 4 / 5) : frame === "arch" ? 3 / 4 : 4 / 5;
  const scale = coverFactor(photo, frameAspect) * sizeScale;
  const sizes = `(min-width: 768px) ${Math.round(base * scale)}rem, ${Math.round((size === "lg" ? 90 : 45) * scale)}vw`;
  /** Rám s orezom, v ňom fotka s výrezom. */
  const img = (frameClass: string, imgClass = "", frameStyle?: CSSProperties) => (
    <div style={{ ...IMAGE_FRAME_STYLE, ...frameStyle }} className={`isolate ${frameClass}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- súbory z Blobu sú už zmenšené */}
      <img
        src={photo.thumbUrl}
        srcSet={photoSrcSet(photo)}
        sizes={sizes}
        alt=""
        loading="lazy"
        draggable={false}
        style={imageStyle(photo)}
        className={`${imgClass} ${veilMute ? "contrast-[.8] saturate-[.6] brightness-110" : ""}`}
      />
      {veil && (
        <div aria-hidden="true" className="absolute inset-0" style={{ background: veilGradient(veil.color, veil.opacity) }} />
      )}
    </div>
  );
  const outer = size === "lg" ? "max-w-[var(--photo-mw,20rem)] md:max-w-none mx-auto" : "";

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
            // Naklonenie nastavuje admin (MovablePhoto), tu iba jemné zväčšenie pri hoveri.
            className="bg-white p-3 pb-10 md:pb-14 rounded-sm shadow-xl shadow-brand-900/25 transition-transform duration-500 hover:scale-[1.03]"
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
  reveal,
  canBleed,
  editor,
}: {
  elements: PageElement[];
  editor: boolean;
  dark: boolean;
  align: BlockStyle["align"];
  intro: boolean;
  /** Prvky sa vynárajú postupne pri scrollovaní. */
  reveal: boolean;
  /** Obsah je v strede bloku → prvok „Fotky" smie ísť cez celú šírku. */
  canBleed: boolean;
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
          : reveal
            ? { className: "", style: { "--ri": i } as CSSProperties }
            : { className: "", style: undefined };
        const first = group[0];
        // Skupina tlačidiel sa skryje celá, iba ak majú všetky rovnaké nastavenie.
        const shows = group.map((e) => e.show ?? "all");
        const groupShow: Visibility = shows.every((v) => v === shows[0]) ? shows[0] : "all";
        const vis = (show: Visibility) =>
          editor ? `relative ${show === "mobile" ? "opacity-60" : ""}` : VISIBILITY_CLASS[show];
        return (
          <div
            key={first.id}
            className={`${anim.className} ${vis(groupShow)}`}
            style={anim.style}
            data-reveal={reveal ? "up" : undefined}
          >
            {editor && <VisibilityTag show={groupShow} />}
            {first.type === "button" ? (
              <div
                className={`flex flex-wrap gap-3 mt-8 ${align === "center" ? "justify-center" : ""}`}
              >
                {group.map((b) =>
                  groupShow === "all" && (b.show ?? "all") !== "all" ? (
                    <span key={b.id} className={`${vis(b.show ?? "all")} ${editor ? "inline-block" : ""}`}>
                      {editor && <VisibilityTag show={b.show ?? "all"} />}
                      <ElementView element={b} dark={dark} align={align} />
                    </span>
                  ) : (
                    <ElementView key={b.id} element={b} dark={dark} align={align} />
                  ),
                )}
              </div>
            ) : (
              <ElementView element={first} dark={dark} align={align} canBleed={canBleed} />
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
  canBleed = false,
}: {
  element: PageElement;
  dark: boolean;
  align: BlockStyle["align"];
  canBleed?: boolean;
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
          style={textLookStyle(e)}
        >
          {/* Pri vlastnej farbe majú čiary rovnakú farbu ako text. */}
          <span className={`h-px w-16 ${e.color ? "bg-current opacity-60" : dark ? "bg-white/60" : "bg-brand-500/60"}`} />
          <span className="font-serif text-2xl md:text-3xl">
            <Scaled scale={e.scale}>{e.text}</Scaled>
          </span>
          <span className={`h-px w-16 ${e.color ? "bg-current opacity-60" : dark ? "bg-white/60" : "bg-brand-500/60"}`} />
        </div>
      );

    case "badge":
      return (
        <p
          className={`inline-block mt-4 px-5 py-1.5 rounded-full font-medium ${
            dark ? "bg-white/15 text-white" : "bg-brand-100 text-brand-800"
          }`}
          style={textLookStyle(e)}
        >
          <Scaled scale={e.scale}>{e.text}</Scaled>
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

    case "gifts": {
      const cols = { 2: "sm:grid-cols-2 max-w-3xl mx-auto", 3: "sm:grid-cols-2 lg:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" }[e.columns];
      return (
        <div className={`grid gap-x-6 gap-y-10 mt-8 ${cols}`}>
          {e.items.map((gift, i) => (
            <div key={i} className="group flex flex-col items-center text-center">
              <span
                className={`w-20 h-20 rounded-full flex items-center justify-center transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 ${
                  dark ? "bg-white/10 text-white ring-1 ring-white/25" : "bg-brand-100 text-brand-600 ring-8 ring-brand-50"
                }`}
              >
                <GiftPictogram gift={gift} className="w-10 h-10" />
              </span>
              {gift.title && (
                <h3 className={`font-serif text-2xl mt-5 ${dark ? "text-white" : "text-brand-900"}`}>{gift.title}</h3>
              )}
              {gift.text && (
                <p className={`mt-2 text-sm leading-relaxed max-w-xs whitespace-pre-line ${dark ? "text-white/80" : "text-slate-600"}`}>
                  <Rich text={gift.text} dark={dark} />
                </p>
              )}
            </div>
          ))}
        </div>
      );
    }

    case "swatches": {
      const n = e.items.length;
      const fill = (c: string) => (c.startsWith("#") ? c : `var(--color-${c})`);
      // Názov priamo na farbe: svetlý text na tmavej farbe.
      const label = (c: string) => (isDarkBackground(c) ? "text-white/90" : "text-slate-800/80");
      if (e.variant === "columns") {
        return (
          <Bleed on={e.bleed && canBleed}>
            <div className="mt-6 flex h-40 md:h-64">
              {e.items.map((sw, i) => (
                <div
                  key={i}
                  className="flex-1 min-w-0 flex items-end justify-center p-2 md:p-4 transition-[flex-grow] duration-500 hover:grow-[1.6]"
                  style={{ background: fill(sw.color) }}
                >
                  <span className={`text-[10px] md:text-sm text-center leading-tight break-words ${label(sw.color)}`}>{sw.name}</span>
                </div>
              ))}
            </div>
          </Bleed>
        );
      }
      if (e.variant === "rows") {
        return (
          <Bleed on={e.bleed && canBleed}>
            <div className="mt-6">
              {e.items.map((sw, i) => (
                <div
                  key={i}
                  className={`h-14 md:h-20 flex items-center px-6 md:px-10 ${center ? "justify-center" : ""}`}
                  style={{ background: fill(sw.color) }}
                >
                  <span className={`text-sm md:text-base tracking-wide ${label(sw.color)}`}>{sw.name}</span>
                </div>
              ))}
            </div>
          </Bleed>
        );
      }
      const shape = e.variant === "squares" ? "rounded-xl" : "rounded-full";
      // Na mobile rovnomerne: 5 → 3 + 2, 7 → 4 + 3 (nie 4 + 1).
      const mobile = e.mobilePerRow || Math.ceil(n / Math.ceil(n / 4));
      const desktop = e.perRow;
      return (
        // Riadky zalamujú prázdne prvky cez celú šírku; medzery medzi riadkami robí `mb-4`
        // (row-gap by sa pri zlome pridal dvakrát).
        <div className={`flex gap-x-4 flex-wrap mt-2 -mb-4 ${center ? "justify-center" : ""}`}>
          {e.items.map((sw, i) => {
            const last = i === n - 1;
            const breakMobile = !last && (i + 1) % mobile === 0;
            const breakDesktop = !last && desktop > 0 && (i + 1) % desktop === 0;
            return (
              <Fragment key={i}>
                <div className="group text-center mb-4">
                  <div
                    className={`mx-auto w-16 h-16 md:w-20 md:h-20 ${shape} shadow-md ring-4 ring-white group-hover:-translate-y-1 group-hover:shadow-lg transition-all`}
                    style={{ background: fill(sw.color) }}
                  />
                  <p className={`text-xs mt-2 ${dark ? "text-white/80" : "text-slate-600"}`}>{sw.name}</p>
                </div>
                {(breakMobile || breakDesktop) && (
                  <div
                    aria-hidden="true"
                    className={`basis-full h-0 ${breakMobile && !breakDesktop ? "md:hidden" : ""} ${
                      breakDesktop && !breakMobile ? "hidden md:block" : ""
                    }`}
                  />
                )}
              </Fragment>
            );
          })}
        </div>
      );
    }

    case "image":
      return e.url ? (
        // Obrázky sú z ľubovoľnej adresy, ktorú zadá admin — next/image by
        // vyžadoval povolené domény v konfigurácii.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={e.url} alt={e.alt} className="mt-6 mx-auto rounded-3xl shadow-lg max-h-[32rem] object-cover" />
      ) : null;

    case "photos":
      if (e.images.length === 0) return null;
      return (
        <Bleed on={e.bleed && canBleed}>
          <PhotosView look={e} images={e.images} />
        </Bleed>
      );

    case "spacer":
      return <div className={{ sm: "h-6", md: "h-12", lg: "h-24" }[e.size]} />;
  }
}

/* ---------- prvok „Fotky" ---------- */

/**
 * Fotky podľa nastavení prvku. Stĺpce a medzera idú cez CSS premenné
 * (`--c` mobil, `--cm` počítač, `--gap`), aby stačili pevné triedy.
 */
/**
 * Obsah cez celú šírku bloku: zruší šírku obsahu aj bočné odsadenie sekcie
 * (px-6). Funguje cez `cqw` sekcie, takže aj v užšom náhľade editora.
 */
function Bleed({ on, children }: { on: boolean; children: ReactNode }) {
  if (!on) return <>{children}</>;
  return (
    <div
      style={{
        width: "calc(100cqw + 2 * var(--side-pad))",
        maxWidth: "none",
        marginLeft: "calc(50% - 50cqw - var(--side-pad))",
      }}
    >
      {children}
    </div>
  );
}

/** Fotka len na počítač → na mobile skrytá. */
const onMobile = (p: PageImage) => (p.mobile ? "" : "hidden md:block");

/** Prvok „Fotky" — bez vonkajších okrajov, výška = presne fotky (odstup od susedov rieši prvok „Medzera"). */
function PhotosView({ look, images }: { look: PhotosLook; images: PageImage[] }) {
  const vars = {
    "--c": look.mobileColumns || Math.min(look.columns, 2),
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
          className="grid items-center gap-[var(--gap)] grid-cols-[repeat(var(--c),minmax(0,1fr))] md:grid-cols-[repeat(var(--cm),minmax(0,1fr))]"
        >
          {images.map((p, i) => (
            <div key={p.url} className={onMobile(p)}>
              {item(p, i)}
            </div>
          ))}
        </div>
      );
    case "masonry":
      return (
        <div style={vars} className="gap-[var(--gap)] columns-[var(--c)] md:columns-[var(--cm)] -mb-[var(--gap)]">
          {images.map((p, i) => (
            <div key={p.url} className={`break-inside-avoid mb-[var(--gap)] ${onMobile(p)}`}>
              {item(p, i)}
            </div>
          ))}
        </div>
      );
    case "collage":
      // Medzera tu znamená, o koľko sa fotky prekrývajú.
      return (
        <div style={vars} className="flex flex-wrap justify-center items-center gap-y-6 px-[calc(var(--gap)/2)]">
          {images.map((p, i) => (
            <div
              key={p.url}
              className={`${onMobile(p)} relative hover:z-10 -mx-[calc(var(--gap)/2)] w-[calc(100%/var(--c))] md:w-[calc(100%/var(--cm))] transition-transform duration-500 hover:rotate-0 hover:scale-[1.03] ${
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
          className="flex items-center overflow-x-auto snap-x snap-mandatory gap-[var(--gap)] [scrollbar-width:thin]"
        >
          {images.map((p, i) => (
            <div
              key={p.url}
              className={`${onMobile(p)} shrink-0 snap-start ${
                look.mobileColumns ? "w-[calc((100%_-_(var(--c)_-_1)_*_var(--gap))_/_var(--c))]" : "w-[80%]"
              } md:w-[calc((100%_-_(var(--cm)_-_1)_*_var(--gap))_/_var(--cm))]`}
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
  const scale = coverFactor(photo, photoAspect(look, photo));
  // Šírka jednej fotky na mobile (rovnako ako stĺpce v PhotosView).
  const mobileVw =
    look.layout === "carousel" && !look.mobileColumns ? 80 : 100 / (look.mobileColumns || Math.min(look.columns, 2));
  // Pod svetlým závojom fotky aj stlmíme — rovnako ako fotky bloku na pozadí.
  const veilMute =
    look.veilOpacity > 0 && look.veil !== "black" && !isDarkBackground(look.veil)
      ? "contrast(.8) saturate(.6) brightness(1.1)"
      : "";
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
        srcSet={photoSrcSet(photo)}
        sizes={`(min-width: 768px) ${Math.round((100 / look.columns) * scale)}vw, ${Math.round(mobileVw * scale)}vw`}
        alt=""
        loading={index < 3 ? undefined : "lazy"}
        style={{ ...imageStyle(photo), filter: [photosFilter(look), veilMute].filter(Boolean).join(" ") || undefined }}
      />
      {look.veilOpacity > 0 && (
        <div aria-hidden="true" className="absolute inset-0" style={{ background: veilGradient(look.veil, look.veilOpacity) }} />
      )}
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
