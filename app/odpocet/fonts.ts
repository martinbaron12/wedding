import {
  Abril_Fatface,
  Bebas_Neue,
  Bodoni_Moda,
  Caveat,
  Cinzel,
  DM_Serif_Display,
  Dancing_Script,
  Fraunces,
  Great_Vibes,
  Instrument_Serif,
  Josefin_Sans,
  Marcellus,
  Parisienne,
  Pinyon_Script,
  Space_Grotesk,
  Syne,
} from "next/font/google";

/**
 * Písma navyše pre odpočty (ostatné sú v app/layout.tsx). Bez preloadu —
 * prehliadač stiahne iba tie, ktoré sa na stránke naozaj použijú.
 * (next/font vyžaduje doslovné objekty — preto bez spoločnej konštanty.)
 */
const bodoni = Bodoni_Moda({ subsets: ["latin", "latin-ext"], preload: false, display: "swap", variable: "--font-cd-bodoni", style: ["normal", "italic"] });
const dmserif = DM_Serif_Display({ subsets: ["latin", "latin-ext"], preload: false, display: "swap", variable: "--font-cd-dmserif", weight: "400", style: ["normal", "italic"] });
const fraunces = Fraunces({ subsets: ["latin", "latin-ext"], preload: false, display: "swap", variable: "--font-cd-fraunces", style: ["normal", "italic"] });
const instrument = Instrument_Serif({ subsets: ["latin", "latin-ext"], preload: false, display: "swap", variable: "--font-cd-instrument", weight: "400", style: ["normal", "italic"] });
const cinzel = Cinzel({ subsets: ["latin", "latin-ext"], preload: false, display: "swap", variable: "--font-cd-cinzel" });
const marcellus = Marcellus({ subsets: ["latin", "latin-ext"], preload: false, display: "swap", variable: "--font-cd-marcellus", weight: "400" });
const abril = Abril_Fatface({ subsets: ["latin", "latin-ext"], preload: false, display: "swap", variable: "--font-cd-abril", weight: "400" });
const greatvibes = Great_Vibes({ subsets: ["latin", "latin-ext"], preload: false, display: "swap", variable: "--font-cd-greatvibes", weight: "400" });
const pinyon = Pinyon_Script({ subsets: ["latin", "latin-ext"], preload: false, display: "swap", variable: "--font-cd-pinyon", weight: "400" });
const parisienne = Parisienne({ subsets: ["latin", "latin-ext"], preload: false, display: "swap", variable: "--font-cd-parisienne", weight: "400" });
const dancing = Dancing_Script({ subsets: ["latin", "latin-ext"], preload: false, display: "swap", variable: "--font-cd-dancing" });
const caveat = Caveat({ subsets: ["latin", "latin-ext"], preload: false, display: "swap", variable: "--font-cd-caveat" });
const josefin = Josefin_Sans({ subsets: ["latin", "latin-ext"], preload: false, display: "swap", variable: "--font-cd-josefin" });
const space = Space_Grotesk({ subsets: ["latin", "latin-ext"], preload: false, display: "swap", variable: "--font-cd-space" });
const syne = Syne({ subsets: ["latin", "latin-ext"], preload: false, display: "swap", variable: "--font-cd-syne" });
const bebas = Bebas_Neue({ subsets: ["latin", "latin-ext"], preload: false, display: "swap", variable: "--font-cd-bebas", weight: "400" });

export const countdownFontVariables = [
  bodoni, dmserif, fraunces, instrument, cinzel, marcellus, abril, greatvibes,
  pinyon, parisienne, dancing, caveat, josefin, space, syne, bebas,
]
  .map((f) => f.variable)
  .join(" ");
