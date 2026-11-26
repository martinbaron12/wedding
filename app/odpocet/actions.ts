"use server";

import { randomBytes } from "node:crypto";

import { eq } from "drizzle-orm";

import { getCurrentUser, isPlatformAdmin } from "@/app/lib/auth";
import { isRateLimited, recordFailure } from "@/app/lib/rate-limit";
import { requirePlatformHost } from "@/app/lib/wedding";
import { db } from "@/db";
import { countdowns } from "@/db/schema";

import { countdownImageUrls, parseCountdown } from "./lib/custom";
import { eventInstant, SLUG_PREFIX_MAX, SLUG_RE, suggestSlug } from "./lib/designs";
import { clientIp, countdownData, deleteBlob, getCountdown, newEditToken, tokenMatches } from "./lib/server";
import { getCustomTemplates } from "./lib/template-settings";

/**
 * Bezplatné odpočty: vytvorenie (bez účtu), úprava a zmazanie cez tajný
 * kľúč z odkazu. Chyby vracajú kód, text si preloží editor.
 */

export type ActionError = "names" | "date" | "invalid" | "slugInvalid" | "slugTaken" | "rate" | "forbidden" | "generic";
type Result<T> = ({ ok: true } & T) | { ok: false; error: ActionError };

const HOUR = 60 * 60 * 1000;
const MAX_CREATES_PER_HOUR = 10;
const SUFFIX_LEN = 6;

function slugPrefixError(prefix: string): ActionError | null {
  return prefix.length > SLUG_PREFIX_MAX || !SLUG_RE.test(prefix) ? "slugInvalid" : null;
}

/**
 * Odkaz = začiatok (od používateľa alebo z mien) + náhodná koncovka, napr.
 * `ema-adam-k3f9q2`. Vďaka koncovke sa odpočet nedá nájsť hádaním mien.
 */
async function freeSlug(prefix: string): Promise<string> {
  const root = (prefix || "svadba").slice(0, SLUG_PREFIX_MAX).replace(/-+$/, "") || "svadba";
  for (;;) {
    const bytes = randomBytes(SUFFIX_LEN);
    const suffix = Array.from(bytes, (b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
    const candidate = `${root}-${suffix}`;
    if (!(await getCountdown(candidate))) return candidate;
  }
}

export async function createCountdownAction(
  input: unknown,
  wantedSlug: string,
): Promise<Result<{ slug: string; token: string }>> {
  await requirePlatformHost();
  await getCustomTemplates(); // aby parseData poznal aj vlastné šablóny
  const parsed = parseCountdown(input);
  if (!parsed.ok) return parsed;
  const data = parsed.data;

  const ip = await clientIp();
  const rateKey = `countdown-create:${ip}`;
  if (await isRateLimited(rateKey, MAX_CREATES_PER_HOUR)) return { ok: false, error: "rate" };

  const wanted = String(wantedSlug ?? "").trim().toLowerCase().replace(/-+$/, "");
  if (wanted) {
    const problem = slugPrefixError(wanted);
    if (problem) return { ok: false, error: problem };
  }
  const slug = await freeSlug(wanted || suggestSlug(data));

  const { token, hash } = newEditToken();
  try {
    await db.insert(countdowns).values({
      slug,
      editTokenHash: hash,
      eventAt: eventInstant(data.date, data.time, data.timeZone),
      data,
      imageUrl: data.image,
      // Odkazy, ktoré vytvorí admin (testovanie), sa nerátajú do metrík.
      internal: isPlatformAdmin(await getCurrentUser()),
    });
  } catch (err) {
    // Súbeh — niekto iný práve uložil rovnaký odkaz.
    if (await getCountdown(slug)) return { ok: false, error: "slugTaken" };
    console.error("[odpocet] uloženie zlyhalo", err);
    return { ok: false, error: "generic" };
  }
  await recordFailure(rateKey, HOUR);
  return { ok: true, slug, token };
}

export async function updateCountdownAction(slug: string, token: string, input: unknown): Promise<Result<object>> {
  await requirePlatformHost();
  const row = await getCountdown(String(slug ?? ""));
  if (!row || !tokenMatches(row, token)) return { ok: false, error: "forbidden" };
  await getCustomTemplates(); // aby parseData poznal aj vlastné šablóny
  const parsed = parseCountdown(input);
  if (!parsed.ok) return parsed;
  const data = parsed.data;

  await db
    .update(countdowns)
    .set({
      data,
      eventAt: eventInstant(data.date, data.time, data.timeZone),
      imageUrl: data.image,
      updatedAt: new Date(),
    })
    .where(eq(countdowns.id, row.id));

  // Fotky, ktoré odpočet po úprave už nepoužíva, zmažeme z úložiska.
  const kept = new Set(countdownImageUrls(data));
  const before = new Set([...countdownImageUrls(countdownData(row)), ...(row.imageUrl ? [row.imageUrl] : [])]);
  for (const url of before) if (!kept.has(url)) await deleteBlob(url);
  return { ok: true };
}

export async function deleteCountdownAction(slug: string, token: string): Promise<Result<object>> {
  await requirePlatformHost();
  const row = await getCountdown(String(slug ?? ""));
  if (!row || !tokenMatches(row, token)) return { ok: false, error: "forbidden" };
  await db.delete(countdowns).where(eq(countdowns.id, row.id));
  for (const url of new Set([...countdownImageUrls(countdownData(row)), ...(row.imageUrl ? [row.imageUrl] : [])])) await deleteBlob(url);
  return { ok: true };
}

/** Počty zobrazení pre zoznam „Vaše odpočty“ v editore. */
export async function countdownStatsAction(items: { slug: string; token: string }[]): Promise<Record<string, number>> {
  await requirePlatformHost();
  const out: Record<string, number> = {};
  for (const { slug, token } of (Array.isArray(items) ? items : []).slice(0, 20)) {
    const row = await getCountdown(String(slug ?? ""));
    if (row && tokenMatches(row, String(token ?? ""))) out[row.slug] = row.views;
  }
  return out;
}
