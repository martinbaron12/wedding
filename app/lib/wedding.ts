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
 *   iný host (pôvodná doména, localhost:3000, Vercel preview…)
 *                             → DEFAULT_WEDDING_SLUG, ak je nastavený
 *
 * Vďaka tomu ostávajú všetky cesty (/guests, /confirmation…) aj odkazy
 * uložené v obsahu stránky rovnaké pre každú svadbu a každá svadba má
 * vlastný origin (cookies, cache prehliadača).
 */
export function slugFromHost(host: string | null): string | null {
  const hostname = host?.split(":")[0].toLowerCase() ?? "";
  for (const root of [process.env.ROOT_DOMAIN?.toLowerCase(), "localhost"]) {
    if (!root || !hostname.endsWith(`.${root}`)) continue;
    const sub = hostname.slice(0, -(root.length + 1));
    if (sub && !sub.includes(".") && sub !== "www") return sub;
  }
  return process.env.DEFAULT_WEDDING_SLUG || null;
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
