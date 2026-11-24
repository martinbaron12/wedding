import { notFound } from "next/navigation";

import { currentOrigin, isPlatformHost } from "@/app/lib/wedding";

import { renderCountdownImage } from "../lib/og";
import { countdownData, getCountdown } from "../lib/server";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Svadobný odpočet";
export const dynamic = "force-dynamic";

/** Náhľad pri zdieľaní odkazu (WhatsApp, Facebook, Messenger…). */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  if (!(await isPlatformHost())) notFound();
  const { slug } = await params;
  const row = await getCountdown(slug);
  if (!row) notFound();
  const data = countdownData(row);
  const host = (await currentOrigin()).replace(/^https?:\/\//, "");
  return renderCountdownImage(data, "og", `${host}/odpocet/${slug}`);
}
