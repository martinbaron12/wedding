import Link from "next/link";
import type { CSSProperties } from "react";

import {
  blockAnchor,
  isDarkBackground,
  type BlockStyle,
  type CardItem,
  type PageBlock,
  type PageElement,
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
  const dark = isDarkBackground(style.background);
  const custom = style.background.startsWith("#");
  // Vlna potrebuje miesto, aby neprekryla obsah.
  const wavePad = style.wave === "top" ? "pt-24" : "";

  return (
    <section
      id={blockAnchor(block)}
      data-block-id={editor ? block.id : undefined}
      className={`relative overflow-hidden px-6 ${custom ? "" : BG_CLASS[style.background]} ${PADDING[style.padding]} ${wavePad} ${
        dark ? "text-white" : ""
      } ${editor ? "cursor-pointer" : ""} ${selected ? "outline-4 -outline-offset-4 outline-dashed outline-brand-500" : ""}`}
      style={custom ? { backgroundColor: style.background } : undefined}
    >
      {style.blobs && <Blobs />}
      {style.wave === "top" && (
        <Wave className="rotate-180 top-0" color={backgroundColor(prevBackground)} />
      )}

      <div
        className={`relative mx-auto ${WIDTH[style.width]} ${
          style.align === "center" ? "text-center" : "text-left"
        } ${style.animation === "reveal" ? "reveal" : ""}`}
      >
        <Elements elements={block.elements} dark={dark} align={style.align} intro={style.animation === "intro"} />
      </div>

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
        >
          {e.text}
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
        <Tag className={`font-serif ${size} ${color}`}>
          <Rich text={e.text} dark={dark} />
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
        >
          <Rich text={e.text} dark={dark} />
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

    case "spacer":
      return <div className={{ sm: "h-6", md: "h-12", lg: "h-24" }[e.size]} />;
  }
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
