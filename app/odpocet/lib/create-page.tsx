import type { Metadata } from "next";
import { headers } from "next/headers";

import { operator } from "@/app/lib/operator";
import { currentOrigin, requirePlatformHost } from "@/app/lib/wedding";

import Editor from "../components/Editor";
import type { CountdownData } from "./designs";
import { getVisibleTemplates } from "./template-settings";
import { UI, UI_LANGS, isUiLang, langFromAcceptLanguage, type UiLang } from "./i18n";

export type CreatePageProps = { searchParams: Promise<{ lang?: string; t?: string; kind?: string }> };

type Primary = CountdownData["kind"];

const PATH: Record<Primary, string> = { countdown: "/odpocet", "save-the-date": "/save-the-date" };

async function pickLang(param: string | undefined): Promise<UiLang> {
  if (isUiLang(param)) return param;
  const fromHeader = langFromAcceptLanguage((await headers()).get("accept-language"), UI_LANGS);
  return isUiLang(fromHeader) ? fromHeader : "en";
}

/** Metadáta stránky na vytvorenie odpočtu / Save the Date. */
export async function createPageMetadata(primary: Primary, { searchParams }: CreatePageProps): Promise<Metadata> {
  const t = UI[await pickLang((await searchParams).lang)];
  const title = primary === "save-the-date" ? t.heroTitleStd : t.heroTitle;
  return {
    title,
    description: t.heroText,
    alternates: { canonical: PATH[primary] },
    openGraph: { title: `${title} — ${operator().product}`, description: t.heroText, type: "website" },
  };
}

/**
 * Bezplatný svadobný odpočet / Save the Date — bez účtu, na hlavnej doméne.
 * /odpocet a /save-the-date sú rovnaké, líšia sa len tým, ktorý typ je prvý.
 */
export async function CreatePage({ primary, searchParams }: CreatePageProps & { primary: Primary }) {
  await requirePlatformHost();
  const sp = await searchParams;
  const catalog = await getVisibleTemplates();
  // Skrytá šablóna sa nedá otvoriť ani cez ?t=.
  const template = sp.t && catalog.some((e) => e.id === sp.t) ? sp.t : undefined;
  const kind = sp.kind === "std" || sp.kind === "save-the-date" ? "save-the-date" : sp.kind === "countdown" ? "countdown" : undefined;
  return (
    <Editor
      uiLang={await pickLang(sp.lang)}
      origin={await currentOrigin()}
      product={operator().product}
      initialTemplate={template}
      initialKind={kind}
      primary={primary}
      catalog={catalog}
    />
  );
}
