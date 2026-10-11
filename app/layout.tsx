import type { Metadata } from "next";
import { Playfair_Display } from "next/font/google";
import "./globals.css";

/** Jediné písmo celej stránky — nadpisy aj text. */
const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: "Peťka & Maťko — Naša svadba",
  description: "Svadobná stránka — všetky informácie na jednom mieste.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="sk"
      className={`${playfair.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-brand-50 text-slate-800">
        {children}
      </body>
    </html>
  );
}
