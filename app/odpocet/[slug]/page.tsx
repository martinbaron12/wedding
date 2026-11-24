import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { eq, sql } from "drizzle-orm";

import { operator } from "@/app/lib/operator";
import { currentOrigin, requirePlatformHost } from "@/app/lib/wedding";
import { db } from "@/db";
import { countdowns } from "@/db/schema";

import PublicView from "../components/PublicView";
import { namesText } from "../lib/designs";
import { CONTENT, formatDate } from "../lib/i18n";
import { countdownData, getCountdown } from "../lib/server";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ embed?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await requirePlatformHost();
  const { slug } = await params;
  const row = await getCountdown(slug);
  if (!row) return {};
  const data = countdownData(row);
  const c = CONTENT[data.lang];
  const title = `${namesText(data)} — ${formatDate(data.lang, data.date)}`;
  const description = data.kind === "save-the-date" ? c.stdShareText : c.shareText;
  return {
    title: { absolute: title },
    description,
    // Obsah od používateľov — do vyhľadávačov nepatrí.
    robots: { index: false, follow: true },
    openGraph: { title, description, type: "website", siteName: operator().product, url: `/odpocet/${slug}` },
    twitter: { card: "summary_large_image", title, description },
  };
}

/** Verejný odpočet — to, čo dostanú hostia na odkaz. */
export default async function CountdownPage({ params, searchParams }: Props) {
  await requirePlatformHost();
  const { slug } = await params;
  const { embed } = await searchParams;
  const row = await getCountdown(slug);
  if (!row) notFound();

  after(async () => {
    await db
      .update(countdowns)
      .set({ views: sql`${countdowns.views} + 1` })
      .where(eq(countdowns.id, row.id));
  });

  return (
    <PublicView
      slug={slug}
      data={countdownData(row)}
      url={`${await currentOrigin()}/odpocet/${slug}`}
      eventAtIso={row.eventAt.toISOString()}
      embed={embed === "1"}
      product={operator().product}
    />
  );
}
