import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";

import { operator } from "@/app/lib/operator";
import { currentOrigin, requirePlatformHost } from "@/app/lib/wedding";

import CanvasPoster from "@/app/odpocet/components/CanvasPoster";
import OwnerPanel from "@/app/odpocet/components/OwnerPanel";
import Poster from "@/app/odpocet/components/Poster";
import StoryView from "@/app/odpocet/components/StoryView";
import Upsell from "@/app/odpocet/components/Upsell";
import { WEDDING_SITE_READY } from "@/app/odpocet/lib/launch";
import { UI, UI_LANGS, isUiLang, langFromAcceptLanguage } from "@/app/odpocet/lib/i18n";
import { countdownData, getCountdown, tokenMatches } from "@/app/odpocet/lib/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Hotovo",
  robots: { index: false, follow: false },
  // Tajný kľúč je v adrese — nech neodíde v hlavičke Referer na iné weby.
  referrer: "no-referrer",
};

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ k?: string }> };

/** Po vytvorení: odkaz, zdieľanie, tajný odkaz na úpravy, QR — iba s tajným kľúčom. */
export default async function CountdownDonePage({ params, searchParams }: Props) {
  await requirePlatformHost();
  const { slug } = await params;
  const { k } = await searchParams;
  const row = await getCountdown(slug);
  if (!row || !tokenMatches(row, k)) notFound();

  const data = countdownData(row);
  const custom = data.custom;
  const fromHeader = langFromAcceptLanguage((await headers()).get("accept-language"), UI_LANGS);
  // Vlastné dizajny majú editor zatiaľ iba po slovensky.
  const uiLang = custom ? "sk" : isUiLang(data.lang) ? data.lang : isUiLang(fromHeader) ? fromHeader : "en";
  const t = UI[uiLang];
  const std = data.kind === "save-the-date";
  const home = "/save-the-date";
  const product = operator().product;
  const url = `/save-the-date/${slug}`;
  const title = std && uiLang === "sk" ? "Hotovo! Vaše Save the Date je online 🎉" : t.doneTitle;

  return (
    <main className="flex-1 bg-gradient-to-b from-rose-50 via-white to-sky-50">
      <nav className="max-w-7xl mx-auto w-full flex items-center justify-between gap-3 px-4 sm:px-6 py-4">
        <Link href={WEDDING_SITE_READY ? "/" : home} className="font-serif text-xl tracking-wide text-slate-900">
          {product}
        </Link>
        <Link href={home} className="text-sm text-slate-600 hover:text-slate-900">
          {t.createAnother} →
        </Link>
      </nav>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-16 grid gap-8 lg:grid-cols-[380px_1fr] items-start">
        <div className="lg:sticky lg:top-6">
          {custom?.type === "canvas" ? (
            <CanvasPoster data={data} canvas={custom.canvas} className="shadow-2xl shadow-black/10 rounded-2xl" />
          ) : custom?.type === "blocks" ? (
            <div className="mx-auto w-full max-w-[360px] h-[min(680px,75vh)] rounded-[42px] border-[9px] border-slate-900 shadow-2xl shadow-black/10 bg-white overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <StoryView data={data} doc={custom.story} slug={slug} fillParent />
            </div>
          ) : (
            <Poster data={data} className="shadow-2xl shadow-black/10 rounded-2xl" />
          )}
        </div>

        <div className="flex flex-col gap-5">
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl text-slate-900">{title}</h1>
            <p className="text-slate-600 mt-2">{t.doneText}</p>
          </div>
          <OwnerPanel t={t} slug={slug} token={k!} origin={await currentOrigin()} data={data} eventAtIso={row.eventAt.toISOString()} />
          <div className="flex flex-wrap gap-2">
            <Link href={url} className="inline-flex items-center min-h-11 px-5 rounded-full bg-slate-900 text-white text-sm font-medium hover:bg-slate-800">
              {t.open} →
            </Link>
            <Link
              href={`${url}/upravit?k=${encodeURIComponent(k!)}`}
              className="inline-flex items-center min-h-11 px-5 rounded-full bg-white border border-slate-200 text-slate-800 text-sm font-medium hover:bg-slate-50"
            >
              {t.continueEditing}
            </Link>
            <Link href={home} className="inline-flex items-center min-h-11 px-5 rounded-full text-slate-600 text-sm hover:text-slate-900">
              {t.createAnother}
            </Link>
          </div>
          <Upsell t={t} product={product} />
        </div>
      </div>
    </main>
  );
}
