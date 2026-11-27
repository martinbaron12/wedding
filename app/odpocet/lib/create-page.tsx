import type { Metadata } from "next";
import { headers } from "next/headers";

import { operator } from "@/app/lib/operator";
import { currentOrigin, requirePlatformHost } from "@/app/lib/wedding";

import Editor from "../components/Editor";
import type { CountdownData } from "./designs";
import { getVisibleTemplates } from "./template-settings";
import {
  UI,
  UI_LANGS,
  isUiLang,
  langFromAcceptLanguage,
  type UiLang,
} from "./i18n";

export type CreatePageProps = {
  searchParams: Promise<{ lang?: string; t?: string; kind?: string }>;
};

type Primary = CountdownData["kind"];

const PATH: Record<Primary, string> = {
  countdown: "/odpocet",
  "save-the-date": "/save-the-date",
};

async function pickLang(param: string | undefined): Promise<UiLang> {
  if (isUiLang(param)) return param;
  const fromHeader = langFromAcceptLanguage(
    (await headers()).get("accept-language"),
    UI_LANGS,
  );
  return isUiLang(fromHeader) ? fromHeader : "en";
}

/** Metadáta stránky na vytvorenie odpočtu / Save the Date (SEO: titulok, kľúčové slová, hreflang). */
export async function createPageMetadata(
  primary: Primary,
  { searchParams }: CreatePageProps,
): Promise<Metadata> {
  const param = (await searchParams).lang;
  const t = UI[await pickLang(param)];
  const path = PATH[primary];
  const { product } = operator();
  return {
    title: { absolute: `${t.seoTitle} | ${product}` },
    description: t.seoDescription,
    keywords: t.seoKeywords,
    alternates: {
      canonical: isUiLang(param) ? `${path}?lang=${param}` : path,
      languages: {
        ...Object.fromEntries(UI_LANGS.map((l) => [l, `${path}?lang=${l}`])),
        "x-default": path,
      },
    },
    openGraph: {
      title: t.seoTitle,
      description: t.seoDescription,
      type: "website",
      siteName: product,
    },
    twitter: {
      card: "summary_large_image",
      title: t.seoTitle,
      description: t.seoDescription,
    },
  };
}

/** Štruktúrované dáta pre Google: webová aplikácia zadarmo + časté otázky. */
function jsonLd(
  t: (typeof UI)[UiLang],
  lang: UiLang,
  url: string,
  product: string,
) {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: `${product} — Save the Date`,
      url,
      description: t.seoDescription,
      inLanguage: lang,
      applicationCategory: "LifestyleApplication",
      operatingSystem: "Any",
      offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      inLanguage: lang,
      mainEntity: t.faq.map(([q, a]) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
  ];
}

/**
 * Bezplatný svadobný odpočet / Save the Date — bez účtu, na hlavnej doméne.
 * /odpocet a /save-the-date sú rovnaké, líšia sa len tým, ktorý typ je prvý.
 */
export async function CreatePage({
  primary,
  searchParams,
}: CreatePageProps & { primary: Primary }) {
  await requirePlatformHost();
  const sp = await searchParams;
  const catalog = await getVisibleTemplates();
  // Skrytá šablóna sa nedá otvoriť ani cez ?t=.
  const template =
    sp.t && catalog.some((e) => e.id === sp.t) ? sp.t : undefined;
  const kind =
    sp.kind === "std" || sp.kind === "save-the-date"
      ? "save-the-date"
      : sp.kind === "countdown"
        ? "countdown"
        : undefined;
  const uiLang = await pickLang(sp.lang);
  const origin = await currentOrigin();
  const ld = JSON.stringify(
    jsonLd(
      UI[uiLang],
      uiLang,
      `${origin}${PATH[primary]}?lang=${uiLang}`,
      operator().product,
    ),
  ).replace(/</g, "\\u003c");
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: ld }}
      />
      <Editor
        uiLang={uiLang}
        origin={origin}
        product={operator().product}
        initialTemplate={template}
        initialKind={kind}
        primary={primary}
        catalog={catalog}
      />
    </>
  );
}
