/**
 * Hlavná stránka poskladaná z blokov (editor v /editor).
 *
 * Blok = jedna sekcia pod sebou (pozadie, odsadenie, vlna, položka v menu…).
 * Obsah bloku = zoznam prvkov v poradí, v akom sa zobrazia (malý nadpis,
 * nadpis, text, tlačidlo, harmonogram, karty…). Admin teda presne určuje,
 * aký typ textu je pod akým.
 *
 * Zdieľané medzi serverom (uloženie, render) a klientom (editor, náhľad).
 */

import type { CSSProperties } from "react";

import { FONTS, type FontId } from "./theme";

/* ---------- prvky ---------- */

export type HeadingSize = "xl" | "lg" | "md" | "sm";
export type TextSize = "lg" | "md" | "sm";
export type CardVariant = "accent" | "filled" | "dashed" | "plain";

export type ScheduleDay = {
  day: string;
  items: { time: string; title: string; desc: string }[];
};
export type CardItem = { title: string; text: string; note: string; variant: CardVariant };
export type Swatch = { color: string; name: string };

/** Piktogramy prvku „Dary“ (kresby v app/components/GiftIcon.tsx). */
export const GIFT_ICONS = [
  "envelope",
  "envelope-heart",
  "money",
  "coins",
  "piggy",
  "plane",
  "house",
  "gift",
  "no-gift",
  "pot",
  "heart",
  "ring",
  "box",
  "champagne",
  "smile",
] as const;
export type GiftIconId = (typeof GIFT_ICONS)[number];
export const GIFT_ICON_LABELS: Record<GiftIconId, string> = {
  envelope: "Obálka",
  "envelope-heart": "Obálka so srdiečkom",
  money: "Bankovka",
  coins: "Mince",
  piggy: "Prasiatko",
  plane: "Cesta",
  house: "Domov",
  gift: "Darček",
  "no-gift": "Žiadne darčeky",
  pot: "Žiadne hrnce",
  heart: "Srdce",
  ring: "Prsteň",
  box: "Krabica na obálky",
  champagne: "Prípitok",
  smile: "Úsmev",
};
export type GiftItem = {
  icon: GiftIconId;
  title: string;
  text: string;
  /** Vlastný nahratý piktogram (PNG v Blobe) — má prednosť pred `icon`. */
  iconUrl?: string;
  /** Vlastný piktogram zafarbiť farbou témy (pre jednofarebné ikony). */
  tint?: boolean;
};

/** Hotové vtipné texty na obálky — editor ich ponúka na jeden klik. */
export const GIFT_PRESETS: GiftItem[] = [
  {
    icon: "envelope",
    title: "Obálka",
    text: "Najobľúbenejší svadobný dar. Nezaberá miesto, netreba ho baliť a veľkosť sedí vždy.",
  },
  {
    icon: "plane",
    title: "Na svadobnú cestu",
    text: "Každá obálka nás posunie bližšie k moru. Tenká obálka = pláž, hrubá = pláž s koktailom.",
  },
  {
    icon: "pot",
    title: "Žiadne hrnce, prosím",
    text: "Hrncov, pohárov a hriankovačov máme dosť. Naša kuchyňa ďalšiu sadu už neunesie.",
  },
  {
    icon: "piggy",
    title: "Hladné prasiatko",
    text: "Šetríme na spoločné bývanie. Prasiatko drží prísnu diétu — papá výhradne obálky.",
  },
  {
    icon: "house",
    title: "Na vlastné hniezdo",
    text: "Každý príspevok je jedna tehlička. O pár rokov vás za to pozveme na kávu.",
  },
  {
    icon: "money",
    title: "Papierové darčeky",
    text: "Ľahké, skladné a zaručene sa hodia k výzdobe aj k našim plánom.",
  },
  {
    icon: "coins",
    title: "Aj drobné sa rátajú",
    text: "Netreba vybieliť trezor — poteší nás každý príspevok, veľký aj malý.",
  },
  {
    icon: "box",
    title: "Krabica na obálky",
    text: "Na svadbe bude čakať krásna krabica. Keď je prázdna, je veľmi smutná. Nedopusťte to.",
  },
  {
    icon: "no-gift",
    title: "Bez balíkov",
    text: "Darčeky domov ťaháme v kufri auta. Obálka sa zmestí aj do vrecka saka.",
  },
  {
    icon: "heart",
    title: "Hlavne prídite",
    text: "Najväčší dar je, že s nami oslávite. Obálka je len bonus. (Ale veľmi milý bonus.)",
  },
  {
    icon: "champagne",
    title: "Na prípitok",
    text: "Ak predsa len prinesiete fľašu, sľubujeme, že ju vypijeme na vaše zdravie.",
  },
];
export type SwatchVariant = "circles" | "squares" | "columns" | "rows";
export const SWATCH_VARIANT_LABELS: Record<SwatchVariant, string> = {
  circles: "Krúžky",
  squares: "Štvorce",
  columns: "Pásy vedľa seba (celá šírka)",
  rows: "Pruhy pod sebou (celá šírka)",
};
/** Vlastný vzhľad textu (malý nadpis, nadpis, text); prázdne = podľa štýlu prvku. */
export type TextLook = {
  /** Veľkosť v % oproti predvolenej (100). */
  scale?: number;
  /** Farba z palety (`brand-500`, `white`, `black`) alebo `#rrggbb`. */
  color?: string;
  weight?: TextWeight;
  italic?: boolean;
  font?: FontId;
};

export const TEXT_WEIGHTS = [300, 400, 500, 600, 700, 800] as const;
export type TextWeight = (typeof TEXT_WEIGHTS)[number];

export const TEXT_WEIGHT_LABELS: Record<TextWeight, string> = {
  300: "Tenké",
  400: "Normálne",
  500: "Stredné",
  600: "Polotučné",
  700: "Tučné",
  800: "Extra tučné",
};

export const TEXT_COLOR_LABELS = {
  "brand-200": "Svetlá",
  "brand-400": "Stredná",
  "brand-500": "Primárna",
  "brand-700": "Tmavšia",
  "brand-900": "Tmavá",
  "brand-950": "Najtmavšia",
  white: "Biela",
  black: "Čierna",
} as const;

/**
 * Predvolená farba textového prvku (keď admin nezvolil vlastnú) — musí
 * zodpovedať triedam v PageBlocks.tsx. `token` = zodpovedajúca farba z výberu.
 */
export function defaultTextColor(
  e: { type: "eyebrow" | "text" | "date" | "badge" } | { type: "heading"; size: HeadingSize },
  dark: boolean,
): { css: string; label: string; token?: keyof typeof TEXT_COLOR_LABELS } {
  const token = (t: keyof typeof TEXT_COLOR_LABELS) => ({ css: cssColor(t), label: TEXT_COLOR_LABELS[t], token: t });
  switch (e.type) {
    case "eyebrow":
      return token(dark ? "brand-200" : "brand-500");
    case "heading":
      return token(dark ? "white" : e.size === "xl" ? "brand-950" : e.size === "md" ? "brand-700" : "brand-900");
    case "text":
      return dark ? { css: "rgb(255 255 255 / 0.85)", label: "Biela, jemne priehľadná" } : { css: "#334155", label: "Tmavosivá" };
    case "date":
    case "badge":
      return dark ? token("white") : { css: cssColor("brand-800"), label: "Tmavá (medzi Tmavšou a Tmavou)" };
  }
}

/** Inline štýl textu podľa `TextLook` (veľkosť rieši `scale` zvlášť). */
export function textLookStyle(look: TextLook): CSSProperties {
  const font = look.font && FONTS.find((f) => f.id === look.font);
  return {
    color: look.color ? cssColor(look.color) : undefined,
    fontWeight: look.weight,
    fontStyle: look.italic === undefined ? undefined : look.italic ? "italic" : "normal",
    fontFamily: font ? `var(${font.cssVar}), Georgia, serif` : undefined,
  };
}

/** Tvar fotky na stránke. */
export type PhotoFrame = "plain" | "soft" | "arch" | "rounded" | "polaroid";

/** Fotka nahraná v editore; výrez (posun + priblíženie) nastavuje admin. */
export type PageImage = {
  url: string;
  /** Zmenšená verzia (640 px) do malých rámov. */
  thumbUrl: string;
  width: number | null;
  height: number | null;
  /** Bod fotky, okolo ktorého je výrez, 0–100 % zľava / zhora. */
  x: number;
  y: number;
  /** Priblíženie, 1 = fotka presne vyplní rám, menej = oddialená (okolo je pozadie). */
  zoom: number;
  /** Zobraziť aj na mobile (inak iba na počítači). */
  mobile: boolean;
};

export type BlockPhotoLayout = "right" | "left" | "right-center" | "left-center" | "top" | "bottom" | "background";

/** Fotka bloku — každá má vlastné umiestnenie, tvar, veľkosť a ručný posun. */
export type BlockPhoto = PageImage & {
  /** `*-center` = text ostane v strede bloku, fotka je v bočnom pruhu vedľa neho. */
  layout: BlockPhotoLayout;
  frame: PhotoFrame;
  /** Veľkosť v % (100 = predvolená, 26rem na počítači). */
  size: number;
  /** Ručný posun v px na počítači; na mobile sa neuplatní. */
  offsetX: number;
  offsetY: number;
  /** Naklonenie v stupňoch (záporné = doľava). */
  rotate: number;
  /** Iný výrez na mobile (iba fotky na pozadí); `null` = rovnaký ako na počítači. */
  mobileCrop: { x: number; y: number; zoom: number } | null;
  /** Závoj cez fotku (nie na pozadí — tam platí závoj bloku); 0 = bez závoja. */
  veil: string;
  veilOpacity: number;
};

/** Nastavenia prvku „Fotky" — rozloženie a vzhľad všetkých fotiek v ňom. */
export type PhotosLook = {
  layout: "grid" | "masonry" | "collage" | "carousel";
  /** Stĺpce na počítači. Pri páse = koľko fotiek vidno naraz. */
  columns: number;
  /** To isté na mobile; 0 = automaticky (najviac 2, pás = jedna fotka a kúsok ďalšej). */
  mobileColumns: number;
  /** Medzera medzi fotkami v px. */
  gap: number;
  aspect: "original" | "1:1" | "4:5" | "3:4" | "3:2" | "16:9";
  frame: "plain" | "arch" | "circle" | "polaroid";
  /** Zaoblenie rohov v px. */
  radius: number;
  /** Okraj v px a jeho farba (z palety alebo `#rrggbb`). */
  border: number;
  borderColor: string;
  shadow: boolean;
  /** Prechod do pozadia: o koľko % zo strany sa okraje fotky strácajú (0 = ostré). */
  fade: number;
  /** Výška fotiek v px na počítači (na mobile 60 %); 0 = podľa pomeru strán. */
  height: number;
  /** Fotky cez celú šírku bloku, bez bočného odsadenia (nie pri fotkách bloku vedľa obsahu). */
  bleed: boolean;
  filter: "none" | "soft" | "bw" | "sepia" | "warm" | "cool" | "vintage" | "dreamy";
  /** Závoj cez každú fotku: farba z palety (alebo `#rrggbb`) a sila 0–100 % (0 = bez závoja). */
  veil: string;
  veilOpacity: number;
  /** Doladenie filtra v % (100 = bez zmeny). */
  brightness: number;
  contrast: number;
  saturation: number;
};

export const PHOTOS_LAYOUT_LABELS: Record<PhotosLook["layout"], string> = {
  grid: "Mriežka",
  masonry: "Mozaika (pôvodné tvary)",
  collage: "Koláž (natočené, cez seba)",
  carousel: "Pás na posúvanie",
};
export const PHOTOS_ASPECT_LABELS: Record<PhotosLook["aspect"], string> = {
  original: "Pôvodný",
  "1:1": "Štvorec",
  "4:5": "Na výšku 4:5",
  "3:4": "Na výšku 3:4",
  "3:2": "Na šírku 3:2",
  "16:9": "Na šírku 16:9",
};
export const PHOTOS_FRAME_LABELS: Record<PhotosLook["frame"], string> = {
  plain: "Normálna",
  arch: "Oblúk",
  circle: "Kruh",
  polaroid: "Polaroid",
};
export const PHOTOS_FILTER_LABELS: Record<PhotosLook["filter"], string> = {
  none: "Farebné",
  soft: "Jemné (slabší kontrast)",
  bw: "Čiernobiele",
  sepia: "Sépia",
  warm: "Teplé",
  cool: "Studené",
  vintage: "Vintage",
  dreamy: "Snové (svetlé, mäkké)",
};

const FILTER_CSS: Record<PhotosLook["filter"], string> = {
  none: "",
  soft: "contrast(.85) saturate(.7) brightness(1.05)",
  bw: "grayscale(1)",
  sepia: "sepia(.6)",
  warm: "sepia(.25) saturate(1.25) hue-rotate(-8deg)",
  cool: "saturate(.9) hue-rotate(12deg) brightness(1.03)",
  vintage: "sepia(.35) contrast(.9) brightness(1.05) saturate(.8)",
  dreamy: "brightness(1.12) contrast(.8) saturate(.85)",
};

/** CSS `filter` fotiek: zvolený filter + doladenie jasu, kontrastu a sýtosti. */
export function photosFilter(look: PhotosLook): string | undefined {
  const parts = [FILTER_CSS[look.filter]];
  if (look.brightness !== 100) parts.push(`brightness(${look.brightness / 100})`);
  if (look.contrast !== 100) parts.push(`contrast(${look.contrast / 100})`);
  if (look.saturation !== 100) parts.push(`saturate(${look.saturation / 100})`);
  return parts.filter(Boolean).join(" ") || undefined;
}

/** Pomer strán rámu fotky (šírka / výška). */
export function photoAspect(look: Pick<PhotosLook, "aspect" | "frame" | "layout">, img: PageImage): number {
  if (look.frame === "circle") return 1;
  const [w, h] = look.aspect === "original" || look.layout === "masonry" ? [0, 0] : look.aspect.split(":").map(Number);
  if (w && h) return w / h;
  return img.width && img.height ? img.width / img.height : 4 / 5;
}

export const DEFAULT_PHOTOS_LOOK: PhotosLook = {
  layout: "grid",
  columns: 3,
  mobileColumns: 0,
  gap: 16,
  aspect: "4:5",
  frame: "plain",
  radius: 12,
  border: 0,
  borderColor: "white",
  shadow: false,
  fade: 0,
  height: 0,
  bleed: false,
  veil: "brand-50",
  veilOpacity: 0,
  filter: "none",
  brightness: 100,
  contrast: 100,
  saturation: 100,
};

export const MIN_PHOTO_SIZE = 40;
export const MAX_PHOTO_SIZE = 180;
/** Najväčší ručný posun fotky bloku v px. */
export const MAX_PHOTO_OFFSET = 400;
/** Najväčšie naklonenie fotky bloku v stupňoch. */
export const MAX_PHOTO_ROTATE = 30;

export const MIN_ZOOM = 0.3;
export const MAX_ZOOM = 4;

/** Rám fotky: orez + jednotky `cq*` pre `imageStyle`. */
export const IMAGE_FRAME_STYLE: CSSProperties = { position: "relative", overflow: "hidden", containerType: "size" };

/**
 * Výrez fotky ako CSS — rovnako na stránke aj v editore. Rodič musí mať
 * `IMAGE_FRAME_STYLE`. Pri zoom 1 fotka presne pokryje rám (ako `cover`),
 * pri menšom je celá menšia a dá sa posúvať v ráme. `x` / `y` fungujú ako
 * `object-position`: 0 = ľavý / horný okraj fotky pri okraji rámu.
 */
export function imageStyle(img: PageImage): CSSProperties {
  if (!img.width || !img.height) {
    // Bez rozmerov (napr. HEIC, ktorý prehliadač nevedel spracovať) — iba cover + zväčšenie.
    const origin = `${img.x}% ${img.y}%`;
    return {
      position: "absolute",
      inset: 0,
      width: "100%",
      height: "100%",
      maxWidth: "none",
      objectFit: "cover",
      objectPosition: origin,
      transformOrigin: origin,
      transform: img.zoom !== 1 ? `scale(${img.zoom})` : undefined,
    };
  }
  const ratio = img.width / img.height;
  const width = `(max(100cqw, 100cqh * ${ratio}) * ${img.zoom})`;
  const height = `(${width} / ${ratio})`;
  return {
    position: "absolute",
    maxWidth: "none",
    width: `calc${width}`,
    height: `calc${height}`,
    left: `calc((100cqw - ${width}) * ${img.x / 100})`,
    top: `calc((100cqh - ${height}) * ${img.y / 100})`,
  };
}

/**
 * Ako `imageStyle`, ale s iným výrezom na mobile (pod `md`). Výrez ide cez CSS
 * premenné, ktoré prepína trieda `RESPONSIVE_CROP_CLASS` — inline štýl
 * media query nepozná.
 */
export function responsiveImageStyle(img: PageImage, mobile: { x: number; y: number; zoom: number }): CSSProperties {
  const vars = {
    "--xd": img.x,
    "--yd": img.y,
    "--zd": img.zoom,
    "--xm": mobile.x,
    "--ym": mobile.y,
    "--zm": mobile.zoom,
  } as CSSProperties;
  if (!img.width || !img.height) {
    const origin = "calc(var(--x) * 1%) calc(var(--y) * 1%)";
    return {
      ...vars,
      position: "absolute",
      inset: 0,
      width: "100%",
      height: "100%",
      maxWidth: "none",
      objectFit: "cover",
      objectPosition: origin,
      transformOrigin: origin,
      transform: "scale(var(--z))",
    };
  }
  const ratio = img.width / img.height;
  const width = `(max(100cqw, 100cqh * ${ratio}) * var(--z))`;
  const height = `(${width} / ${ratio})`;
  return {
    ...vars,
    position: "absolute",
    maxWidth: "none",
    width: `calc${width}`,
    height: `calc${height}`,
    left: `calc((100cqw - ${width}) * var(--x) / 100)`,
    top: `calc((100cqh - ${height}) * var(--y) / 100)`,
  };
}

/** Prepína výrez z `responsiveImageStyle`: mobil / od `md` počítač. */
export const RESPONSIVE_CROP_CLASS =
  "[--x:var(--xm)] [--y:var(--ym)] [--z:var(--zm)] md:[--x:var(--xd)] md:[--y:var(--yd)] md:[--z:var(--zd)]";

/** Rozmer fotky v ráme v px (pre ťahanie v editore). */
/**
 * Koľkokrát je vykreslená fotka širšia ako jej rám (orez „cover“ a zväčšenie)
 * — o toľko treba zväčšiť `sizes`, inak si prehliadač (hlavne mobil s 3×
 * displejom) vyberie malý náhľad a fotka je rozmazaná.
 */
/**
 * `srcset` so skutočnými šírkami súborov. Náhľad má 640 px a zobrazovacia
 * verzia 2560 px na DLHŠEJ strane — fotka na výšku je teda široká len
 * 427 / 1707 px. Keby sme uviedli „640w“, prehliadač by náhľad roztiahol
 * a fotka by bola rozmazaná.
 */
export function photoSrcSet(img: Pick<PageImage, "url" | "thumbUrl" | "width" | "height">): string | undefined {
  if (img.thumbUrl === img.url) return undefined;
  // Bez rozmerov počítame s horším prípadom (na výšku 2 : 3).
  const ratio = img.width && img.height ? img.width / img.height : 2 / 3;
  const across = (longSide: number) => Math.max(1, Math.round(ratio >= 1 ? longSide : longSide * ratio));
  const full = img.width ? Math.min(img.width, across(2560)) : across(2560);
  return `${img.thumbUrl} ${across(640)}w, ${img.url} ${full}w`;
}

export function coverFactor(img: PageImage, frameAspect: number): number {
  return imageBox(img, frameAspect, 1).width / frameAspect;
}

export function imageBox(img: PageImage, frameWidth: number, frameHeight: number): { width: number; height: number } {
  if (!img.width || !img.height) return { width: frameWidth * img.zoom, height: frameHeight * img.zoom };
  const ratio = img.width / img.height;
  const width = Math.max(frameWidth, frameHeight * ratio) * img.zoom;
  return { width, height: width / ratio };
}

/** Všetky súbory fotiek na stránke (na zmazanie z Blobu, keď sa fotka odstráni). */
export function pageImageUrls(page: PageContent): string[] {
  const images = page.blocks.flatMap((b) => [
    ...b.style.photos,
    ...b.elements.flatMap((e) => (e.type === "photos" ? e.images : [])),
  ]);
  const giftIcons = page.blocks.flatMap((b) =>
    b.elements.flatMap((e) => (e.type === "gifts" ? e.items.map((g) => g.iconUrl ?? "") : [])),
  );
  return [...new Set([...images.flatMap((i) => [i.url, i.thumbUrl]), ...giftIcons])].filter(Boolean);
}

/** Na akých zariadeniach je obsah vidieť (hranica = `md`, 768 px). */
export type Visibility = "all" | "desktop" | "mobile";
export const VISIBILITY_LABELS: Record<Visibility, string> = {
  all: "Všade",
  desktop: "Iba na počítači (na mobile skryté)",
  mobile: "Iba na mobile (na počítači skryté)",
};
/** Tailwind triedy pre `Visibility` na obale bloku / prvku. */
export const VISIBILITY_CLASS: Record<Visibility, string> = {
  all: "",
  desktop: "hidden md:block",
  mobile: "md:hidden",
};

export type PageElement = {
  id: string;
  /** Kde je prvok vidieť; chýba = všade (staršie uloženia). */
  show?: Visibility;
} & (
  | ({ type: "eyebrow"; text: string } & TextLook)
  | ({ type: "heading"; text: string; size: HeadingSize } & TextLook)
  | { type: "ornament" }
  | ({ type: "text"; text: string; size: TextSize } & TextLook)
  | ({ type: "date"; text: string } & TextLook)
  | ({ type: "badge"; text: string } & TextLook)
  | { type: "button"; text: string; href: string; variant: "primary" | "secondary" }
  | { type: "list"; items: string[] }
  | { type: "countdown"; target: string }
  | { type: "schedule"; days: ScheduleDay[] }
  | { type: "cards"; columns: 1 | 2 | 3; items: CardItem[] }
  | { type: "gifts"; columns: 2 | 3 | 4; items: GiftItem[] }
  | {
      type: "swatches";
      items: Swatch[];
      variant: SwatchVariant;
      /** Pásy cez celú šírku bloku, bez bočného odsadenia (iba pásy / pruhy). */
      bleed: boolean;
      /** Koľko farieb v riadku na počítači; 0 = všetky v jednom (zalomí sa samo). */
      perRow: number;
      /** Koľko farieb v riadku na mobile; 0 = automaticky rovnomerne (najviac 4). */
      mobilePerRow: number;
    }
  | { type: "image"; url: string; alt: string }
  | ({ type: "photos"; images: PageImage[] } & PhotosLook)
  | { type: "spacer"; size: "sm" | "md" | "lg" }
);

export type ElementType = PageElement["type"];

/** Popisy pre editor — poradie = poradie v ponuke „Pridať prvok". */
export const ELEMENT_LABELS: Record<ElementType, string> = {
  eyebrow: "Malý nadpis (VEĽKÉ písmená)",
  heading: "Nadpis",
  ornament: "Ozdobná čiarka ✦",
  text: "Text",
  date: "Dátum medzi čiarami",
  badge: "Štítok (pilulka)",
  button: "Tlačidlo / odkaz",
  list: "Zoznam",
  countdown: "Odpočítavanie",
  schedule: "Harmonogram",
  cards: "Karty",
  gifts: "Dary (piktogramy)",
  swatches: "Farebná paleta",
  image: "Obrázok",
  photos: "Fotky",
  spacer: "Medzera",
};

export const HEADING_SIZE_LABELS: Record<HeadingSize, string> = {
  xl: "Obrovský (úvod)",
  lg: "Veľký (sekcia)",
  md: "Stredný",
  sm: "Malý",
};

export const TEXT_SIZE_LABELS: Record<TextSize, string> = {
  lg: "Väčší",
  md: "Normálny",
  sm: "Menší",
};

export const CARD_VARIANT_LABELS: Record<CardVariant, string> = {
  accent: "Biela s farebným pásikom",
  filled: "Plná farba",
  dashed: "Prerušovaný okraj",
  plain: "Jednoduchá biela",
};

export const PHOTO_FRAME_LABELS: Record<PhotoFrame, string> = {
  plain: "Normálna",
  soft: "Jemná (bez rámu, splýva s pozadím)",
  arch: "Oblúk",
  rounded: "Zaoblené rohy",
  polaroid: "Polaroid",
};

/* ---------- bloky ---------- */

export const BACKGROUNDS = [
  "white",
  "brand-50",
  "brand-100",
  "brand-200",
  "gradient",
  "brand-500",
  "brand-800",
  "brand-950",
] as const;
export type BackgroundToken = (typeof BACKGROUNDS)[number];

export const BACKGROUND_LABELS: Record<BackgroundToken, string> = {
  white: "Biela",
  "brand-50": "Najsvetlejšia",
  "brand-100": "Svetlá",
  "brand-200": "Jemná",
  gradient: "Prechod (ako úvod)",
  "brand-500": "Primárna",
  "brand-800": "Tmavá",
  "brand-950": "Najtmavšia",
};

export type Padding = "none" | "sm" | "md" | "lg" | "xl";

export type BlockStyle = {
  /** Farba z témy alebo vlastná `#rrggbb`. */
  background: BackgroundToken | string;
  padding: Padding;
  /** Odsadenie na mobile; prázdne = rovnaké ako na počítači. */
  mobilePadding: Padding | "";
  /** Kde je blok vidieť. */
  show: Visibility;
  width: "narrow" | "normal" | "wide" | "full";
  align: "center" | "left";
  /** Vlnitý prechod do susedného bloku (farba susedného bloku). */
  wave: "none" | "top" | "bottom";
  /** Pomaly sa pohybujúce rozmazané škvrny (ako v úvode). */
  blobs: boolean;
  /** `intro` = prvky postupne „vyplávajú" po načítaní, `reveal` = pri scrollovaní. */
  animation: "none" | "reveal" | "intro";
  /**
   * Fotky bloku, každá s vlastným umiestnením. Fotky „na pozadí" sú vedľa
   * seba cez celý blok (najviac 4, na mobile iba prvá).
   */
  photos: BlockPhoto[];
  /** Závoj cez fotky na pozadí: farba z palety (alebo `#rrggbb`) a sila 0–100 %. */
  photoVeil: string;
  photoVeilOpacity: number;
  /** Fotky na pozadí sa na styku prelínajú (inak ostrý okraj). */
  photoBlend: boolean;
};

export type PageBlock = {
  id: string;
  /** Názov v editore (návštevník ho nevidí). */
  name: string;
  hidden: boolean;
  /** Položka v hornom menu; prázdne = blok v menu nie je. */
  navLabel: string;
  /** ID pre odkazy (`#info`); prázdne = použije sa `id` bloku. */
  anchor: string;
  style: BlockStyle;
  elements: PageElement[];
};

export type PageContent = {
  /** Text vľavo v hornom menu. */
  navTitle: string;
  blocks: PageBlock[];
};

export const PADDING_LABELS: Record<Padding, string> = {
  none: "Žiadne (obsah až po okraj)",
  sm: "Malé",
  md: "Stredné",
  lg: "Veľké",
  xl: "Obrovské (úvod)",
};
export const MOBILE_PADDING_LABELS: Record<Padding | "", string> = {
  "": "Rovnaké ako na počítači",
  ...PADDING_LABELS,
};
export const WIDTH_LABELS: Record<BlockStyle["width"], string> = {
  narrow: "Úzka",
  normal: "Normálna",
  wide: "Široká",
  full: "Celá obrazovka",
};
export const WAVE_LABELS: Record<BlockStyle["wave"], string> = {
  none: "Žiadna",
  bottom: "Dole",
  top: "Hore",
};
export const ANIMATION_LABELS: Record<BlockStyle["animation"], string> = {
  none: "Žiadna",
  reveal: "Pri scrollovaní",
  intro: "Postupne po načítaní",
};

export const PHOTO_LAYOUT_LABELS: Record<BlockPhotoLayout, string> = {
  right: "Vpravo od obsahu",
  left: "Vľavo od obsahu",
  "right-center": "Vpravo, text ostane v strede",
  "left-center": "Vľavo, text ostane v strede",
  top: "Nad obsahom",
  bottom: "Pod obsahom",
  background: "Na celom pozadí",
};

export const VEIL_COLORS = [
  "white",
  "brand-50",
  "brand-100",
  "brand-200",
  "brand-500",
  "brand-800",
  "brand-950",
  "black",
] as const;

export const VEIL_LABELS: Record<(typeof VEIL_COLORS)[number], string> = {
  white: "Biela",
  "brand-50": "Najsvetlejšia",
  "brand-100": "Svetlá",
  "brand-200": "Jemná",
  "brand-500": "Primárna",
  "brand-800": "Tmavá",
  "brand-950": "Najtmavšia",
  black: "Čierna",
};

/** Farba z palety / `#rrggbb` ako CSS hodnota. */
export function cssColor(token: string): string {
  if (token.startsWith("#")) return token;
  if (token === "white") return "#ffffff";
  if (token === "black") return "#000000";
  return `var(--color-${token})`;
}

/** Text v bloku má byť svetlý? Pri fotkách na pozadí rozhoduje výrazný závoj. */
export function isDarkBlock(style: BlockStyle): boolean {
  if (style.photos.some((p) => p.layout === "background") && style.photoVeilOpacity >= 40) {
    return style.photoVeil === "black" || isDarkBackground(style.photoVeil);
  }
  return isDarkBackground(style.background);
}

export const DEFAULT_STYLE: BlockStyle = {
  background: "white",
  padding: "md",
  mobilePadding: "",
  show: "all",
  width: "normal",
  align: "center",
  wave: "none",
  blobs: false,
  animation: "reveal",
  photos: [],
  photoVeil: "brand-50",
  photoVeilOpacity: 75,
  photoBlend: false,
};

export function blockAnchor(block: PageBlock): string {
  return block.anchor || block.id;
}

/** Je pozadie tmavé? (→ svetlý text) */
export function isDarkBackground(bg: string): boolean {
  if (bg === "brand-500" || bg === "brand-800" || bg === "brand-950") return true;
  if (!HEX.test(bg)) return false;
  const n = parseInt(bg.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 150;
}

/* ---------- nové prvky a bloky (editor) ---------- */

export function newId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function newElement(type: ElementType): PageElement {
  const id = newId();
  switch (type) {
    case "eyebrow":
      return { id, type, text: "Malý nadpis", scale: 100 };
    case "heading":
      return { id, type, text: "Nadpis", size: "lg", scale: 100 };
    case "ornament":
      return { id, type };
    case "text":
      return { id, type, text: "Sem napíšte text.", size: "md" };
    case "date":
      return { id, type, text: "27. 8. 2027", scale: 100 };
    case "badge":
      return { id, type, text: "od 15:00", scale: 100 };
    case "button":
      return { id, type, text: "Potvrdiť účasť", href: "/confirmation", variant: "primary" };
    case "list":
      return { id, type, items: ["Prvá položka", "Druhá položka"] };
    case "countdown":
      return { id, type, target: "2027-08-27T15:00" };
    case "schedule":
      return {
        id,
        type,
        days: [{ day: "27. 8.", items: [{ time: "15:00", title: "Príchod hostí", desc: "" }] }],
      };
    case "cards":
      return {
        id,
        type,
        columns: 3,
        items: [{ title: "Názov", text: "Text karty.", note: "", variant: "accent" }],
      };
    case "gifts":
      return { id, type, columns: 3, items: GIFT_PRESETS.slice(0, 3).map((g) => ({ ...g })) };
    case "swatches":
      return { id, type, items: [{ color: "#b3d1ee", name: "Nebeská" }], variant: "circles", bleed: false, perRow: 0, mobilePerRow: 0 };
    case "image":
      return { id, type, url: "", alt: "" };
    case "photos":
      return { id, type, images: [], ...DEFAULT_PHOTOS_LOOK };
    case "spacer":
      return { id, type, size: "md" };
  }
}

/** Typy blokov = šablóny s predvyplnenými prvkami. */
export const BLOCK_TEMPLATES: { id: string; label: string; create: () => PageBlock }[] = [
  {
    id: "hero",
    label: "Úvod (veľký nadpis, dátum, odpočítavanie)",
    create: () =>
      block("Úvod", { background: "gradient", padding: "xl", wave: "bottom", blobs: true, animation: "intro" }, [
        el({ type: "eyebrow", text: "S láskou Vás pozývame" }),
        el({ type: "heading", text: "Peťka *&* Maťko", size: "xl" }),
        el({ type: "date", text: "27. 8. 2027" }),
        el({ type: "countdown", target: "2027-08-27T15:00" }),
      ]),
  },
  {
    id: "text",
    label: "Text s nadpisom",
    create: () =>
      block(
        "Text",
        {},
        [
          el({ type: "eyebrow", text: "Malý nadpis" }),
          el({ type: "heading", text: "Nadpis sekcie", size: "lg" }),
          el({ type: "ornament" }),
          el({ type: "text", text: "Sem napíšte text.", size: "lg" }),
        ],
        { navLabel: "Info", anchor: "info" },
      ),
  },
  {
    id: "schedule",
    label: "Harmonogram",
    create: () =>
      block(
        "Harmonogram",
        { background: "brand-100" },
        [
          el({ type: "eyebrow", text: "Program" }),
          el({ type: "heading", text: "Harmonogram", size: "lg" }),
          el({ type: "ornament" }),
          newElement("schedule"),
        ],
        { navLabel: "Harmonogram", anchor: "harmonogram" },
      ),
  },
  {
    id: "cards",
    label: "Karty (napr. ubytovanie)",
    create: () =>
      block(
        "Karty",
        {},
        [
          el({ type: "eyebrow", text: "Malý nadpis" }),
          el({ type: "heading", text: "Nadpis", size: "lg" }),
          el({ type: "ornament" }),
          newElement("cards"),
        ],
        { navLabel: "Ubytovanie", anchor: "ubytovanie" },
      ),
  },
  {
    id: "gifts",
    label: "Dary (obálky, piktogramy)",
    create: () =>
      block(
        "Dary",
        {},
        [
          el({ type: "eyebrow", text: "Dary" }),
          el({ type: "heading", text: "Čo nám priniesť?", size: "lg" }),
          el({ type: "ornament" }),
          el({
            type: "text",
            text: "Najväčší dar je, že s nami oslávite. Ak by ste nás chceli predsa len obdarovať, potešíme sa obálke — a tu je prečo:",
            size: "lg",
          }),
          {
            id: newId(),
            type: "gifts",
            columns: 4,
            items: [GIFT_PRESETS[0], GIFT_PRESETS[1], GIFT_PRESETS[2], GIFT_PRESETS[3]].map((g) => ({ ...g })),
          },
        ],
        { navLabel: "Dary", anchor: "dary" },
      ),
  },
  {
    id: "swatches",
    label: "Farebná paleta",
    create: () =>
      block("Paleta", {}, [el({ type: "eyebrow", text: "Odporúčaná paleta" }), newElement("swatches")], {
        navLabel: "Dress code",
        anchor: "dresscode",
      }),
  },
  {
    id: "button",
    label: "Tlačidlo s textom",
    create: () =>
      block("Tlačidlo", {}, [
        el({ type: "text", text: "Dajte nám prosím vedieť, či prídete.", size: "lg" }),
        newElement("button"),
      ]),
  },
  {
    id: "footer",
    label: "Pätička",
    create: () =>
      block("Pätička", { background: "brand-800", wave: "top", animation: "none" }, [
        el({ type: "heading", text: "Tešíme sa na Vás", size: "md" }),
        el({ type: "text", text: "Peťka & Maťko · 27. 8. 2027", size: "md" }),
      ]),
  },
  {
    id: "photos",
    label: "Fotky (iba fotky)",
    create: () =>
      block("Fotky", { padding: "md", width: "wide" }, [newElement("photos")], { navLabel: "Fotky", anchor: "fotky" }),
  },
  {
    id: "empty",
    label: "Prázdny blok",
    create: () => block("Nový blok", {}, []),
  },
];

/* ---------- pôvodná stránka (predvolený obsah) ---------- */

type NoId<T> = T extends unknown ? Omit<T, "id"> : never;

function el(e: NoId<PageElement>): PageElement {
  return { id: newId(), ...e } as PageElement;
}

function block(
  name: string,
  style: Partial<BlockStyle>,
  elements: PageElement[],
  extra: Partial<Pick<PageBlock, "navLabel" | "anchor">> = {},
): PageBlock {
  return {
    id: newId(),
    name,
    hidden: false,
    navLabel: extra.navLabel ?? "",
    anchor: extra.anchor ?? "",
    style: { ...DEFAULT_STYLE, ...style },
    elements,
  };
}

const MAPS_URL =
  "https://www.google.com/maps/place/Villa+Theresia/@49.1039059,18.7123454,17z/data=!3m1!4b1!4m6!3m5!1s0x4714f72f411ee1b5:0xdb4ddf090fbf1dcc!8m2!3d49.1039059!4d18.7149203!16s%2Fg%2F11h6qmwd0_";

/** Obsah, ktorý mala stránka pred editorom. Platí, kým admin nič neuloží. */
export function defaultPage(): PageContent {
  return {
    navTitle: "P & M",
    blocks: [
      block("Úvod", { background: "gradient", padding: "xl", width: "narrow", wave: "bottom", blobs: true, animation: "intro" }, [
        el({ type: "eyebrow", text: "S láskou Vás pozývame" }),
        el({ type: "heading", text: "Peťka *&* Maťko", size: "xl" }),
        el({ type: "date", text: "27.8.2027" }),
        el({ type: "countdown", target: "2027-08-27T15:00" }),
        el({
          type: "text",
          size: "lg",
          text: "Budeme radi, ak náš veľký deň strávite s nami. Nižšie nájdete všetky praktické informácie, aby ste si svadbu užili bez starostí.",
        }),
        el({ type: "button", text: "Potvrdiť účasť", href: "/confirmation", variant: "primary" }),
        el({ type: "button", text: "Informácie ↓", href: "#info", variant: "secondary" }),
      ]),
      block(
        "Kde a kedy",
        {},
        [
          el({ type: "eyebrow", text: "Hlavné informácie" }),
          el({ type: "heading", text: "Kde a kedy", size: "lg" }),
          el({ type: "ornament" }),
          el({ type: "eyebrow", text: "Piatok" }),
          el({ type: "heading", text: "27. 8. 2027", size: "lg" }),
          el({ type: "badge", text: "od 15:00" }),
          el({ type: "heading", text: "Villa Theresia", size: "md" }),
          el({ type: "text", text: "Kunerad", size: "lg" }),
        ],
        { navLabel: "Info", anchor: "info" },
      ),
      block(
        "Harmonogram",
        { background: "brand-100" },
        [
          el({ type: "eyebrow", text: "Program" }),
          el({ type: "heading", text: "Harmonogram", size: "lg" }),
          el({ type: "ornament" }),
          el({
            type: "schedule",
            days: [
              {
                day: "27. 8. 2027",
                items: [
                  { time: "14:00", title: "Príchod hostí", desc: "Privítanie s malým občerstvením." },
                  { time: "15:00", title: "Civilný obrad", desc: "Villa Theresia Kunerad." },
                  { time: "16:00", title: "Gratulácie & foto", desc: "Spoločné fotenie." },
                  { time: "16:30", title: "Príchod do sály", desc: "Penzión Modrý Kameň — welcome drink." },
                  { time: "17:30", title: "Slávnostná večera", desc: "Prvý chod a prípitok mladomanželov." },
                  { time: "20:00", title: "Prvý tanec", desc: "Otvorenie tanečného parketu." },
                  { time: "22:00", title: "Krájanie torty", desc: "Sladká chvíľka a druhá večera." },
                  { time: "00:00", title: "Polnočná zábava", desc: "Prekvapenia, hry a tanec do rána." },
                ],
              },
              {
                day: "28. 8. 2027",
                items: [
                  { time: "11:00", title: "Cirkevný obrad", desc: "Svadobný obrad v kostole." },
                  { time: "Po obrade", title: "Popravky", desc: "U Kašmanovcov doma." },
                ],
              },
            ],
          }),
        ],
        { navLabel: "Harmonogram", anchor: "harmonogram" },
      ),
      block(
        "Dress code",
        {},
        [
          el({ type: "eyebrow", text: "Čo si obliecť" }),
          el({ type: "heading", text: "Dress code", size: "lg" }),
          el({ type: "ornament" }),
          el({
            type: "cards",
            columns: 2,
            items: [
              {
                title: "Formálne, s nádychom modrej",
                text: "Prosíme Vás o slávnostné oblečenie v odtieňoch **modrej** — od ľadovej a svetlomodrej cez púdrovú až po dusty blue. Chceme, aby fotky ladili s atmosférou dňa.",
                note: "",
                variant: "filled",
              },
              {
                title: "Prosíme vyhnúť sa",
                text: "✕ bielej a slonovinovej farbe (patrí neveste 😊)\n✕ výrazným neónovým odtieňom\n✕ športovému a plážovému oblečeniu",
                note: "",
                variant: "dashed",
              },
            ],
          }),
          el({ type: "spacer", size: "md" }),
          el({ type: "eyebrow", text: "Odporúčaná paleta" }),
          el({
            type: "swatches",
            variant: "circles",
            bleed: false,
            perRow: 0,
            mobilePerRow: 0,
            items: [
              { color: "#e3f0fa", name: "Ice blue" },
              { color: "#c6e0f5", name: "Light blue" },
              { color: "#b3d1ee", name: "Powder blue" },
              { color: "#7aa5e0", name: "Sky blue" },
              { color: "#5e88ba", name: "Dusty blue" },
            ],
          }),
        ],
        { navLabel: "Dress code", anchor: "dresscode" },
      ),
      block(
        "Ubytovanie",
        { background: "brand-100" },
        [
          el({ type: "eyebrow", text: "Kde prespať" }),
          el({ type: "heading", text: "Ubytovanie", size: "lg" }),
          el({ type: "ornament" }),
          el({
            type: "cards",
            columns: 3,
            items: [
              {
                title: "Penzión Modrý Kameň",
                text: "Miesto svadobnej hostiny — obmedzený počet izieb.",
                note: "Rezervácia na heslo „Svadba Baron“ do 30. 6. 2026.",
                variant: "accent",
              },
              {
                title: "Hotel Lipa ***",
                text: "5 minút autom od miesta konania.",
                note: "Zľava 15 % pre svadobných hostí.",
                variant: "accent",
              },
              {
                title: "Apartmány u Kováčov",
                text: "Rodinné apartmány pre 2–4 osoby.",
                note: "Ideálne pre rodiny s deťmi.",
                variant: "accent",
              },
            ],
          }),
          el({
            type: "text",
            size: "md",
            text: "Odporúčame si ubytovanie rezervovať čo najskôr — kapacity sú obmedzené.",
          }),
        ],
        { navLabel: "Ubytovanie", anchor: "ubytovanie" },
      ),
      block(
        "Doprava",
        {},
        [
          el({ type: "eyebrow", text: "Ako sa k nám dostanete" }),
          el({ type: "heading", text: "Doprava", size: "lg" }),
          el({ type: "ornament" }),
          el({ type: "text", size: "lg", text: "🚗 Do Villa Theresia Kunerad sa dá dostať iba autom." }),
          el({
            type: "text",
            size: "lg",
            text: "🚕 Od 20:00 do 4:00 bude zabezpečený taxikár, ktorý vás odvezie kamkoľvek do 30 km od Villa Theresia Kunerad.",
          }),
          el({ type: "button", text: "📍 Otvoriť v Google Mapách", href: MAPS_URL, variant: "primary" }),
        ],
        { navLabel: "Doprava", anchor: "doprava" },
      ),
      block("Pätička", { background: "brand-800", wave: "top", animation: "none" }, [
        el({ type: "heading", text: "Tešíme sa na Vás", size: "md" }),
        el({ type: "text", text: "Peťka & Maťko · 27. 8. 2027", size: "md" }),
      ]),
    ],
  };
}

/* ---------- validácia (dáta z DB alebo z klienta) ---------- */

const HEX = /^#[0-9a-f]{6}$/i;
const ID = /^[a-z0-9-]{1,40}$/i;

function str(v: unknown, max = 2000): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}
function oneOf<T extends string>(v: unknown, options: readonly T[], fallback: T): T {
  return options.includes(v as T) ? (v as T) : fallback;
}
function arr(v: unknown, max: number): unknown[] {
  return Array.isArray(v) ? v.slice(0, max) : [];
}
function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
}
function id(v: unknown): string {
  return typeof v === "string" && ID.test(v) ? v : newId();
}
/** Odkaz: relatívny (/…), kotva (#…), http(s), mailto/tel. Iné (javascript:) zahodíme. */
export function safeHref(v: unknown): string {
  const s = str(v, 1000).trim();
  return /^(\/|#|https?:\/\/|mailto:|tel:)/i.test(s) ? s : "";
}
function num(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}
function httpsUrl(v: unknown): string {
  const s = str(v, 1000);
  return /^https:\/\//i.test(s) ? s : "";
}
function images(v: unknown, max = 12): PageImage[] {
  return arr(v, max).flatMap((raw) => {
    const i = obj(raw);
    const url = httpsUrl(i.url);
    if (!url) return [];
    const dim = (d: unknown) => (Number.isInteger(d) && (d as number) > 0 ? (d as number) : null);
    return [
      {
        url,
        thumbUrl: httpsUrl(i.thumbUrl) || url,
        width: dim(i.width),
        height: dim(i.height),
        x: num(i.x, 0, 100, 50),
        y: num(i.y, 0, 100, 50),
        zoom: num(i.zoom, MIN_ZOOM, MAX_ZOOM, 1),
        mobile: i.mobile !== false,
      },
    ];
  });
}
const BLOCK_PHOTO_LAYOUTS = ["right", "left", "right-center", "left-center", "top", "bottom", "background"] as const;
const PHOTO_FRAMES = ["plain", "soft", "arch", "rounded", "polaroid"] as const;

/**
 * Fotky bloku. Staršie uloženie malo umiestnenie, tvar, veľkosť a posun
 * spoločné pre blok (`photoLayout`…) — tie slúžia ako predvolené hodnoty.
 */
function blockPhotos(s: Record<string, unknown>): BlockPhoto[] {
  const raw = arr(s.photos, 12);
  return images(raw).map((img, i) => {
    const p = obj(raw.find((r) => obj(r).url === img.url) ?? raw[i]);
    const frame = oneOf(p.frame, PHOTO_FRAMES, oneOf(s.photoFrame, PHOTO_FRAMES, "plain"));
    return {
      ...img,
      layout: oneOf(p.layout, BLOCK_PHOTO_LAYOUTS, oneOf(s.photoLayout, BLOCK_PHOTO_LAYOUTS, "right")),
      frame,
      size: Math.round(num(p.size, MIN_PHOTO_SIZE, MAX_PHOTO_SIZE, num(s.photoSize, MIN_PHOTO_SIZE, MAX_PHOTO_SIZE, 100))),
      offsetX: Math.round(num(p.offsetX, -MAX_PHOTO_OFFSET, MAX_PHOTO_OFFSET, i === 0 ? num(s.photoX, -MAX_PHOTO_OFFSET, MAX_PHOTO_OFFSET, 0) : 0)),
      offsetY: Math.round(num(p.offsetY, -MAX_PHOTO_OFFSET, MAX_PHOTO_OFFSET, i === 0 ? num(s.photoY, -MAX_PHOTO_OFFSET, MAX_PHOTO_OFFSET, 0) : 0)),
      // Polaroid bol predtým vždy naklonený o −3°.
      rotate: Math.round(num(p.rotate, -MAX_PHOTO_ROTATE, MAX_PHOTO_ROTATE, frame === "polaroid" ? -3 : 0)),
      veil: (VEIL_COLORS as readonly string[]).includes(str(p.veil, 20)) || HEX.test(str(p.veil, 20)) ? str(p.veil, 20) : "brand-50",
      veilOpacity: Math.round(num(p.veilOpacity, 0, 100, 0)),
      mobileCrop:
        p.mobileCrop && typeof p.mobileCrop === "object"
          ? {
              x: num(obj(p.mobileCrop).x, 0, 100, img.x),
              y: num(obj(p.mobileCrop).y, 0, 100, img.y),
              zoom: num(obj(p.mobileCrop).zoom, MIN_ZOOM, MAX_ZOOM, img.zoom),
            }
          : null,
    };
  });
}

function color(v: unknown): string {
  const s = str(v, 20);
  return HEX.test(s) || /^brand-(50|[1-9]00|950)$/.test(s) ? s : "brand-200";
}

function sanitizeElement(raw: unknown): PageElement | null {
  const e = obj(raw);
  const eid = id(e.id);
  switch (e.type) {
    case "eyebrow":
      return { id: eid, type: "eyebrow", text: str(e.text, 200), ...sanitizeTextLook(e) };
    case "date":
    case "badge":
      return { id: eid, type: e.type, text: str(e.text, 200), ...sanitizeTextLook(e) };
    case "heading":
      return {
        id: eid,
        type: "heading",
        text: str(e.text, 300),
        size: oneOf(e.size, ["xl", "lg", "md", "sm"], "lg"),
        ...sanitizeTextLook(e),
      };
    case "ornament":
      return { id: eid, type: "ornament" };
    case "text":
      return {
        id: eid,
        type: "text",
        text: str(e.text),
        size: oneOf(e.size, ["lg", "md", "sm"], "md"),
        ...sanitizeTextLook(e),
      };
    case "button":
      return {
        id: eid,
        type: "button",
        text: str(e.text, 100),
        href: safeHref(e.href),
        variant: oneOf(e.variant, ["primary", "secondary"], "primary"),
      };
    case "list":
      return { id: eid, type: "list", items: arr(e.items, 50).map((i) => str(i, 300)) };
    case "countdown":
      return { id: eid, type: "countdown", target: str(e.target, 30) };
    case "schedule":
      return {
        id: eid,
        type: "schedule",
        days: arr(e.days, 10).map((d) => {
          const day = obj(d);
          return {
            day: str(day.day, 60),
            items: arr(day.items, 40).map((i) => {
              const it = obj(i);
              return { time: str(it.time, 30), title: str(it.title, 200), desc: str(it.desc, 500) };
            }),
          };
        }),
      };
    case "cards":
      return {
        id: eid,
        type: "cards",
        columns: e.columns === 1 ? 1 : e.columns === 2 ? 2 : 3,
        items: arr(e.items, 24).map((c) => {
          const card = obj(c);
          return {
            title: str(card.title, 200),
            text: str(card.text),
            note: str(card.note, 500),
            variant: oneOf(card.variant, ["accent", "filled", "dashed", "plain"], "accent"),
          };
        }),
      };
    case "gifts":
      return {
        id: eid,
        type: "gifts",
        columns: e.columns === 2 ? 2 : e.columns === 4 ? 4 : 3,
        items: arr(e.items, 24).map((g) => {
          const gift = obj(g);
          return {
            icon: oneOf(gift.icon, GIFT_ICONS, "envelope"),
            title: str(gift.title, 200),
            text: str(gift.text, 1000),
            iconUrl: httpsUrl(gift.iconUrl),
            tint: gift.tint !== false,
          };
        }),
      };
    case "swatches":
      return {
        id: eid,
        type: "swatches",
        items: arr(e.items, 20).map((s) => {
          const sw = obj(s);
          return { color: color(sw.color), name: str(sw.name, 60) };
        }),
        variant: oneOf(e.variant, ["circles", "squares", "columns", "rows"], "circles"),
        bleed: e.bleed === true,
        perRow: Math.round(num(e.perRow, 0, 10, 0)),
        mobilePerRow: Math.round(num(e.mobilePerRow, 0, 6, 0)),
      };
    case "image":
      return { id: eid, type: "image", url: /^https?:\/\//i.test(str(e.url)) ? str(e.url, 1000) : "", alt: str(e.alt, 200) };
    case "photos":
      return { id: eid, type: "photos", images: images(e.images, 40), ...sanitizePhotosLook(e) };
    case "spacer":
      return { id: eid, type: "spacer", size: oneOf(e.size, ["sm", "md", "lg"], "md") };
    default:
      return null;
  }
}

function sanitizeTextLook(e: Record<string, unknown>): TextLook {
  const color = str(e.color, 20);
  return {
    scale: num(e.scale, 50, 250, 100),
    color: HEX.test(color) || color === "white" || color === "black" || /^brand-(50|[1-9]00|950)$/.test(color) ? color : undefined,
    weight: TEXT_WEIGHTS.includes(e.weight as TextWeight) ? (e.weight as TextWeight) : undefined,
    italic: typeof e.italic === "boolean" ? e.italic : undefined,
    font: FONTS.some((f) => f.id === e.font) ? (e.font as FontId) : undefined,
  };
}

function sanitizePhotosLook(e: Record<string, unknown>): PhotosLook {
  const d = DEFAULT_PHOTOS_LOOK;
  const borderColor = str(e.borderColor, 20);
  return {
    layout: oneOf(e.layout, ["grid", "masonry", "collage", "carousel"], d.layout),
    columns: Math.round(num(e.columns, 1, 6, d.columns)),
    mobileColumns: Math.round(num(e.mobileColumns, 0, 3, d.mobileColumns)),
    gap: Math.round(num(e.gap, 0, 64, d.gap)),
    aspect: oneOf(e.aspect, ["original", "1:1", "4:5", "3:4", "3:2", "16:9"], d.aspect),
    frame: oneOf(e.frame, ["plain", "arch", "circle", "polaroid"], d.frame),
    radius: Math.round(num(e.radius, 0, 64, d.radius)),
    border: Math.round(num(e.border, 0, 16, d.border)),
    borderColor: (VEIL_COLORS as readonly string[]).includes(borderColor) || HEX.test(borderColor) ? borderColor : d.borderColor,
    shadow: typeof e.shadow === "boolean" ? e.shadow : d.shadow,
    fade: Math.round(num(e.fade, 0, 45, d.fade)),
    height: Math.round(num(e.height, 0, 900, d.height)),
    bleed: typeof e.bleed === "boolean" ? e.bleed : d.bleed,
    veil: (VEIL_COLORS as readonly string[]).includes(str(e.veil, 20)) || HEX.test(str(e.veil, 20)) ? str(e.veil, 20) : d.veil,
    veilOpacity: Math.round(num(e.veilOpacity, 0, 100, d.veilOpacity)),
    filter: oneOf(e.filter, ["none", "soft", "bw", "sepia", "warm", "cool", "vintage", "dreamy"], d.filter),
    brightness: Math.round(num(e.brightness, 50, 150, d.brightness)),
    contrast: Math.round(num(e.contrast, 50, 150, d.contrast)),
    saturation: Math.round(num(e.saturation, 0, 200, d.saturation)),
  };
}

function sanitizeStyle(raw: unknown): BlockStyle {
  const s = obj(raw);
  const bg = str(s.background, 20);
  return {
    background: (BACKGROUNDS as readonly string[]).includes(bg) || HEX.test(bg) ? bg : "white",
    padding: oneOf(s.padding, ["none", "sm", "md", "lg", "xl"], "md"),
    mobilePadding: oneOf(s.mobilePadding, ["", "none", "sm", "md", "lg", "xl"], ""),
    show: oneOf(s.show, ["all", "desktop", "mobile"], "all"),
    width: oneOf(s.width, ["narrow", "normal", "wide", "full"], "normal"),
    align: oneOf(s.align, ["center", "left"], "center"),
    wave: oneOf(s.wave, ["none", "top", "bottom"], "none"),
    blobs: s.blobs === true,
    animation: oneOf(s.animation, ["none", "reveal", "intro"], "reveal"),
    photos: blockPhotos(s),
    // Staršie uloženie malo iba svetlý / tmavý závoj.
    photoVeil:
      (VEIL_COLORS as readonly string[]).includes(str(s.photoVeil, 20)) || HEX.test(str(s.photoVeil, 20))
        ? str(s.photoVeil, 20)
        : s.photoTone === "dark"
          ? "brand-950"
          : "brand-50",
    photoVeilOpacity: num(s.photoVeilOpacity, 0, 100, s.photoTone === "dark" ? 70 : 75),
    photoBlend: s.photoBlend === true,
  };
}

/** Zvaliduje celý obsah stránky; neplatné časti zahodí. `null` = úplne neplatné. */
export function sanitizePage(raw: unknown): PageContent | null {
  const p = obj(raw);
  if (!Array.isArray(p.blocks)) return null;
  return {
    navTitle: str(p.navTitle, 40),
    blocks: arr(p.blocks, 60).map((b) => {
      const blk = obj(b);
      return {
        id: id(blk.id),
        name: str(blk.name, 80),
        hidden: blk.hidden === true,
        navLabel: str(blk.navLabel, 40).trim(),
        anchor: str(blk.anchor, 40).replace(/[^a-z0-9-]/gi, "").toLowerCase(),
        style: sanitizeStyle(blk.style),
        elements: arr(blk.elements, 80)
          .map((raw) => {
            const el = sanitizeElement(raw);
            const show = oneOf(obj(raw).show, ["all", "desktop", "mobile"], "all");
            return el && show !== "all" ? { ...el, show } : el;
          })
          .filter((e): e is PageElement => e != null),
      };
    }),
  };
}
