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

export type PageElement = { id: string } & (
  | { type: "eyebrow"; text: string }
  | { type: "heading"; text: string; size: HeadingSize }
  | { type: "ornament" }
  | { type: "text"; text: string; size: TextSize }
  | { type: "date"; text: string }
  | { type: "badge"; text: string }
  | { type: "button"; text: string; href: string; variant: "primary" | "secondary" }
  | { type: "list"; items: string[] }
  | { type: "countdown"; target: string }
  | { type: "schedule"; days: ScheduleDay[] }
  | { type: "cards"; columns: 1 | 2 | 3; items: CardItem[] }
  | { type: "swatches"; items: Swatch[] }
  | { type: "image"; url: string; alt: string }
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
  swatches: "Farebná paleta",
  image: "Obrázok",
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

export type BlockStyle = {
  /** Farba z témy alebo vlastná `#rrggbb`. */
  background: BackgroundToken | string;
  padding: "sm" | "md" | "lg" | "xl";
  width: "narrow" | "normal" | "wide";
  align: "center" | "left";
  /** Vlnitý prechod do susedného bloku (farba susedného bloku). */
  wave: "none" | "top" | "bottom";
  /** Pomaly sa pohybujúce rozmazané škvrny (ako v úvode). */
  blobs: boolean;
  /** `intro` = prvky postupne „vyplávajú" po načítaní, `reveal` = pri scrollovaní. */
  animation: "none" | "reveal" | "intro";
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

export const PADDING_LABELS: Record<BlockStyle["padding"], string> = {
  sm: "Malé",
  md: "Stredné",
  lg: "Veľké",
  xl: "Obrovské (úvod)",
};
export const WIDTH_LABELS: Record<BlockStyle["width"], string> = {
  narrow: "Úzka",
  normal: "Normálna",
  wide: "Široká",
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

export const DEFAULT_STYLE: BlockStyle = {
  background: "white",
  padding: "md",
  width: "normal",
  align: "center",
  wave: "none",
  blobs: false,
  animation: "reveal",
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
      return { id, type, text: "Malý nadpis" };
    case "heading":
      return { id, type, text: "Nadpis", size: "lg" };
    case "ornament":
      return { id, type };
    case "text":
      return { id, type, text: "Sem napíšte text.", size: "md" };
    case "date":
      return { id, type, text: "27. 8. 2027" };
    case "badge":
      return { id, type, text: "od 15:00" };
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
    case "swatches":
      return { id, type, items: [{ color: "brand-200", name: "Nebeská" }] };
    case "image":
      return { id, type, url: "", alt: "" };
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
      block("Text", {}, [
        el({ type: "eyebrow", text: "Malý nadpis" }),
        el({ type: "heading", text: "Nadpis sekcie", size: "lg" }),
        el({ type: "ornament" }),
        el({ type: "text", text: "Sem napíšte text.", size: "lg" }),
      ]),
  },
  {
    id: "schedule",
    label: "Harmonogram",
    create: () =>
      block("Harmonogram", { background: "brand-100" }, [
        el({ type: "eyebrow", text: "Program" }),
        el({ type: "heading", text: "Harmonogram", size: "lg" }),
        el({ type: "ornament" }),
        newElement("schedule"),
      ]),
  },
  {
    id: "cards",
    label: "Karty (napr. ubytovanie)",
    create: () =>
      block("Karty", {}, [
        el({ type: "eyebrow", text: "Malý nadpis" }),
        el({ type: "heading", text: "Nadpis", size: "lg" }),
        el({ type: "ornament" }),
        newElement("cards"),
      ]),
  },
  {
    id: "swatches",
    label: "Farebná paleta",
    create: () =>
      block("Paleta", {}, [el({ type: "eyebrow", text: "Odporúčaná paleta" }), newElement("swatches")]),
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
                day: "27. 8.",
                items: [
                  { time: "15:00", title: "Príchod hostí", desc: "Privítanie s malým občerstvením." },
                  { time: "15:30", title: "Civilný obrad", desc: "Villa Theresia Kunerad." },
                  { time: "16:00", title: "Gratulácie & foto", desc: "Spoločné fotenie." },
                  { time: "16:30", title: "Príchod do sály", desc: "Penzión Modrý Kameň — welcome drink." },
                  { time: "17:30", title: "Slávnostná večera", desc: "Prvý chod a prípitok mladomanželov." },
                  { time: "20:00", title: "Prvý tanec", desc: "Otvorenie tanečného parketu." },
                  { time: "22:00", title: "Krájanie torty", desc: "Sladká chvíľka a druhá večera." },
                  { time: "00:00", title: "Polnočná zábava", desc: "Prekvapenia, hry a tanec do rána." },
                ],
              },
              {
                day: "28. 8.",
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
                text: "Prosíme Vás o slávnostné oblečenie v jemných, pastelových farbách — ideálne odtiene **svetlomodrej**, púdrovej, béžovej či šedej. Chceme, aby fotky ladili s atmosférou dňa.",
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
            items: [
              { color: "brand-200", name: "Nebeská" },
              { color: "brand-300", name: "Nezábudka" },
              { color: "#e2e8f0", name: "Perla" },
              { color: "#e7e5e4", name: "Piesočná" },
              { color: "#ffe4e6", name: "Púdrová" },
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
function color(v: unknown): string {
  const s = str(v, 20);
  return HEX.test(s) || /^brand-(50|[1-9]00|950)$/.test(s) ? s : "brand-200";
}

function sanitizeElement(raw: unknown): PageElement | null {
  const e = obj(raw);
  const eid = id(e.id);
  switch (e.type) {
    case "eyebrow":
    case "date":
    case "badge":
      return { id: eid, type: e.type, text: str(e.text, 200) };
    case "heading":
      return { id: eid, type: "heading", text: str(e.text, 300), size: oneOf(e.size, ["xl", "lg", "md", "sm"], "lg") };
    case "ornament":
      return { id: eid, type: "ornament" };
    case "text":
      return { id: eid, type: "text", text: str(e.text), size: oneOf(e.size, ["lg", "md", "sm"], "md") };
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
    case "swatches":
      return {
        id: eid,
        type: "swatches",
        items: arr(e.items, 20).map((s) => {
          const sw = obj(s);
          return { color: color(sw.color), name: str(sw.name, 60) };
        }),
      };
    case "image":
      return { id: eid, type: "image", url: /^https?:\/\//i.test(str(e.url)) ? str(e.url, 1000) : "", alt: str(e.alt, 200) };
    case "spacer":
      return { id: eid, type: "spacer", size: oneOf(e.size, ["sm", "md", "lg"], "md") };
    default:
      return null;
  }
}

function sanitizeStyle(raw: unknown): BlockStyle {
  const s = obj(raw);
  const bg = str(s.background, 20);
  return {
    background: (BACKGROUNDS as readonly string[]).includes(bg) || HEX.test(bg) ? bg : "white",
    padding: oneOf(s.padding, ["sm", "md", "lg", "xl"], "md"),
    width: oneOf(s.width, ["narrow", "normal", "wide"], "normal"),
    align: oneOf(s.align, ["center", "left"], "center"),
    wave: oneOf(s.wave, ["none", "top", "bottom"], "none"),
    blobs: s.blobs === true,
    animation: oneOf(s.animation, ["none", "reveal", "intro"], "reveal"),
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
        navLabel: str(blk.navLabel, 40),
        anchor: str(blk.anchor, 40).replace(/[^a-z0-9-]/gi, "").toLowerCase(),
        style: sanitizeStyle(blk.style),
        elements: arr(blk.elements, 80)
          .map(sanitizeElement)
          .filter((e): e is PageElement => e != null),
      };
    }),
  };
}
