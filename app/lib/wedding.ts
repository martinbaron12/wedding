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
 *   app.<ROOT_DOMAIN>         → platforma (landing, registrácia, účty, platby)
 *   <ROOT_DOMAIN>, www.…      → platforma; ak je nastavený ROOT_WEDDING_SLUG,
 *                               tak táto svadba (a platforma je iba na app.)
 *   localhost:3000            → to isté ako <ROOT_DOMAIN>
 *   iný host (Vercel preview…) → DEFAULT_WEDDING_SLUG, ak je nastavený
 *
 * ROOT_WEDDING_SLUG je na prechodné obdobie, keď hlavná doména
 * (petkamatko.sk) patrí jednej svadbe a predaj beží na jej subdoménach.
 * Po presune na doménu biznisu ho stačí nenastaviť.
 *
 * Vďaka tomu ostávajú všetky cesty (/guests, /confirmation…) aj odkazy
 * uložené v obsahu stránky rovnaké pre každú svadbu a každá svadba má
 * vlastný origin (cookies, cache prehliadača).
 */

/** Subdoména platformy, keď hlavnú doménu obsadila svadba (ROOT_WEDDING_SLUG). */
export const PLATFORM_SUBDOMAIN = "app";

export function rootWeddingSlug(): string | null {
  return process.env.ROOT_WEDDING_SLUG?.trim().toLowerCase() || null;
}

function roots(): string[] {
  return [process.env.ROOT_DOMAIN?.trim().toLowerCase(), "localhost"].filter(
    (r): r is string => Boolean(r),
  );
}

export function slugFromHost(host: string | null): string | null {
  const hostname = host?.split(":")[0].toLowerCase() ?? "";
  for (const root of roots()) {
    if (hostname === root || hostname === `www.${root}`) return rootWeddingSlug();
    if (!hostname.endsWith(`.${root}`)) continue;
    const sub = hostname.slice(0, -(root.length + 1));
    if (sub === PLATFORM_SUBDOMAIN) return null;
    if (sub && !sub.includes(".")) return sub;
  }
  return process.env.DEFAULT_WEDDING_SLUG || null;
}

/** Je aktuálny request na platforme (landing, registrácia, účet)? */
export async function isPlatformHost(): Promise<boolean> {
  return slugFromHost((await headers()).get("host")) === null;
}

/** Stránky platformy — na doméne svadby neexistujú (404). */
export async function requirePlatformHost(): Promise<void> {
  if (!(await isPlatformHost())) notFound();
}

/**
 * Koreňová doména (s portom) a protokol z pohľadu aktuálneho requestu:
 * na `app.petkamatko.sk` aj `jozko.petkamatko.sk` → `petkamatko.sk`,
 * lokálne `localhost:3000`.
 */
async function rootHost(): Promise<{ proto: string; host: string }> {
  const h = await headers();
  const [hostname = "localhost", port] = (h.get("host") ?? "localhost:3000").toLowerCase().split(":");
  const proto =
    h.get("x-forwarded-proto") ?? (process.env.NODE_ENV === "production" ? "https" : "http");
  const root =
    roots().find((r) => hostname === r || hostname.endsWith(`.${r}`)) ??
    process.env.ROOT_DOMAIN?.trim().toLowerCase() ??
    hostname;
  return { proto, host: port ? `${root}:${port}` : root };
}

/** Doména, pod ktorou dostávajú svadby subdomény (`petkamatko.sk`). */
export async function weddingBaseHost(): Promise<string> {
  return (await rootHost()).host;
}

/**
 * Adresa svadby: `https://<slug>.petkamatko.sk`, svadba z ROOT_WEDDING_SLUG
 * priamo `https://petkamatko.sk`, lokálne `http://<slug>.localhost:3000`.
 */
export async function weddingOrigin(slug: string): Promise<string> {
  const { proto, host } = await rootHost();
  return slug === rootWeddingSlug() ? `${proto}://${host}` : `${proto}://${slug}.${host}`;
}

/** Adresa platformy (registrácia, /moje-svadby, platby). */
export async function platformOrigin(): Promise<string> {
  const { proto, host } = await rootHost();
  return rootWeddingSlug() ? `${proto}://${PLATFORM_SUBDOMAIN}.${host}` : `${proto}://${host}`;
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

/** Origin aktuálneho requestu (`https://nasden.online`, `https://jozko.nasden.online`). */
export async function currentOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  const proto =
    h.get("x-forwarded-proto") ?? (process.env.NODE_ENV === "production" ? "https" : "http");
  return `${proto}://${host}`;
}
