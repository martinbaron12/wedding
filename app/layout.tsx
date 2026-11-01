import type { Metadata } from "next";
import {
  Cormorant_Garamond,
  EB_Garamond,
  Lora,
  Montserrat,
  Nunito,
  Playfair_Display,
} from "next/font/google";

import { DEFAULT_THEME, customFontId, themeCss } from "./lib/theme";
import { getCustomFonts, getTheme } from "./lib/theme-server";
import { getWedding } from "./lib/wedding";
import "./globals.css";

/**
 * Jediné písmo celej stránky — nadpisy aj text. Predvolené je Playfair;
 * ostatné sú na výber v /design (app/lib/theme.ts → FONTS). Tie majú
 * `preload: false`, takže prehliadač ich stiahne, iba keď sú zvolené.
 */
const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
});
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  preload: false,
});
const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  preload: false,
});
const ebGaramond = EB_Garamond({
  variable: "--font-eb-garamond",
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  preload: false,
});
const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  preload: false,
});
const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  preload: false,
});

const fontVariables = [playfair, cormorant, lora, ebGaramond, montserrat, nunito]
  .map((f) => f.variable)
  .join(" ");

export async function generateMetadata(): Promise<Metadata> {
  const wedding = await getWedding();
  return {
    title: wedding ? `${wedding.name} — Naša svadba` : "Svadobná stránka",
    description: "Svadobná stránka — všetky informácie na jednom mieste.",
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Dizajn nastavený adminom (farby + písmo) prepíše predvolené
  // :root premenné z globals.css.
  // Neznáma svadba (404) → predvolený dizajn.
  const wedding = await getWedding();
  const [theme, customFonts] = wedding
    ? await Promise.all([getTheme(wedding.id), getCustomFonts(wedding.id)])
    : [DEFAULT_THEME, []];
  // Vlastné písmo z Google Fonts treba načítať stylesheetom.
  const activeCustomFont = customFonts.find((f) => f.id === customFontId(theme.font));

  return (
    <html
      lang="sk"
      className={`${fontVariables} h-full antialiased`}
    >
      <head>
        {activeCustomFont && (
          <>
            <link rel="preconnect" href="https://fonts.googleapis.com" />
            <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
            <link rel="stylesheet" href={activeCustomFont.cssUrl} />
          </>
        )}
        <style
          id="site-theme"
          dangerouslySetInnerHTML={{ __html: themeCss(theme, customFonts) }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-brand-50 text-slate-800">
        {children}
      </body>
    </html>
  );
}
