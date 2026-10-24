import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";

import { db } from "@/db";
import { weddings, type Wedding } from "@/db/schema";

/**
 * Ktorá svadba sa zobrazuje — rozhoduje host (doména), nie cesta:
 *
 *   peta-mato.<ROOT_DOMAIN>   → svadba so slugom `peta-mato`
 *   peta-mato.localhost:3000  → to isté lokálne (bez nastavovania DNS)
 *   <ROOT_DOMAIN>, www.<ROOT_DOMAIN>, localhost:3000
 *                             → hlavná doména (landing, účty) — žiadna svadba
 *   iný host (pôvodná doména, Vercel preview…)
 *                             → DEFAULT_WEDDING_SLUG, ak je nastavený
 *
 * Vďaka tomu ostávajú všetky cesty (/guests, /confirmation…) aj odkazy
 * uložené v obsahu stránky rovnaké pre každú svadbu a každá svadba má
 * vlastný origin (cookies, cache prehliadača).
 */
export function slugFromHost(host: string | null): string | null {
  const hostname = host?.split(":")[0].toLowerCase() ?? "";
  for (const root of [process.env.ROOT_DOMAIN?.toLowerCase(), "localhost"]) {
    if (!root) continue;
    if (hostname === root || hostname === `www.${root}`) return null;
    if (!hostname.endsWith(`.${root}`)) continue;
    const sub = hostname.slice(0, -(root.length + 1));
    if (sub && !sub.includes(".")) return sub;
  }
  return process.env.DEFAULT_WEDDING_SLUG || null;
}

/** Je aktuálny request na hlavnej doméne (landing, registrácia, účet)? */
export async function isPlatformHost(): Promise<boolean> {
  return slugFromHost((await headers()).get("host")) === null;
}

/** Stránky hlavnej domény — na doméne svadby neexistujú (404). */
export async function requirePlatformHost(): Promise<void> {
  if (!(await isPlatformHost())) notFound();
}

/**
 * Adresa svadby z pohľadu hlavnej domény: `tvojadomena.sk` →
 * `https://<slug>.tvojadomena.sk`, lokálne `http://<slug>.localhost:3000`.
 */
export async function weddingOrigin(slug: string): Promise<string> {
  const h = await headers();
  const host = (h.get("host") ?? "localhost:3000").replace(/^www\./, "");
  const proto = h.get("x-forwarded-proto") ?? (process.env.NODE_ENV === "production" ? "https" : "http");
  return `${proto}://${slug}.${host}`;
}

/** Svadba pre aktuálny request (raz za request vďaka `cache`). */
export const getWedding = cache(async (): Promise<Wedding | null> => {
  const slug = slugFromHost((await headers()).get("host"));
  if (!slug) return null;
  const [row] = await db.select().from(weddings).where(eq(weddings.slug, slug));
  return row ?? null;
});

/** Ako `getWedding`, ale neznáma svadba = 404. */
export async function requireWedding(): Promise<Wedding> {
  const wedding = await getWedding();
  if (!wedding) notFound();
  return wedding;
}
