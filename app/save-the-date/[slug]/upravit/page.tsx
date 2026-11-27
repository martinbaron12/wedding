import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { operator } from "@/app/lib/operator";
import { currentOrigin, requirePlatformHost } from "@/app/lib/wedding";

import CustomEditor from "@/app/odpocet/components/CustomEditor";
import Editor from "@/app/odpocet/components/Editor";
import { getVisibleTemplates } from "@/app/odpocet/lib/template-settings";
import { UI_LANGS, isUiLang, langFromAcceptLanguage } from "@/app/odpocet/lib/i18n";
import { countdownData, getCountdown, tokenMatches } from "@/app/odpocet/lib/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Úprava odpočtu",
  robots: { index: false, follow: false },
  // Tajný kľúč je v adrese — nech neodíde v hlavičke Referer na iné weby.
  referrer: "no-referrer",
};

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ k?: string }> };

/** Úprava odpočtu — iba s tajným kľúčom z odkazu (`?k=`). */
export default async function EditCountdownPage({ params, searchParams }: Props) {
  await requirePlatformHost();
  const { slug } = await params;
  const { k } = await searchParams;
  const row = await getCountdown(slug);
  if (!row || !tokenMatches(row, k)) notFound();

  const catalog = await getVisibleTemplates();
  const data = countdownData(row);
  const fromHeader = langFromAcceptLanguage((await headers()).get("accept-language"), UI_LANGS);
  const uiLang = isUiLang(data.lang) ? data.lang : isUiLang(fromHeader) ? fromHeader : "en";

  if (data.custom) {
    return <CustomEditor mode={data.custom.type} uiLang="sk" origin={await currentOrigin()} product={operator().product} edit={{ slug, token: k!, data }} />;
  }

  return (
    <Editor
      uiLang={uiLang}
      origin={await currentOrigin()}
      product={operator().product}
      catalog={catalog}
      edit={{ slug, token: k!, data, views: row.views, eventAtIso: row.eventAt.toISOString() }}
    />
  );
}
