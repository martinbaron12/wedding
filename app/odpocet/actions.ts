"use server";

import { eq } from "drizzle-orm";

import { isRateLimited, recordFailure } from "@/app/lib/rate-limit";
import { requirePlatformHost } from "@/app/lib/wedding";
import { db } from "@/db";
import { countdowns } from "@/db/schema";

import { eventInstant, parseData, SLUG_RE, suggestSlug } from "./lib/designs";
import { clientIp, deleteBlob, getCountdown, newEditToken, tokenMatches } from "./lib/server";
import { getCustomTemplates } from "./lib/template-settings";

/**
 * Bezplatné odpočty: vytvorenie (bez účtu), úprava a zmazanie cez tajný
 * kľúč z odkazu. Chyby vracajú kód, text si preloží editor.
 */

export type ActionError = "names" | "date" | "invalid" | "slugInvalid" | "slugTaken" | "rate" | "forbidden" | "generic";
type Result<T> = ({ ok: true } & T) | { ok: false; error: ActionError };

const HOUR = 60 * 60 * 1000;
const MAX_CREATES_PER_HOUR = 10;
const RESERVED = new Set(["new", "novy", "upravit", "edit", "admin", "api", "odpocet", "countdown", "save-the-date"]);

function slugError(slug: string): ActionError | null {
  if (slug.length < 3 || slug.length > 40 || !SLUG_RE.test(slug)) return "slugInvalid";
  if (RESERVED.has(slug)) return "slugTaken";
  return null;
}

/** Je odkaz voľný? (kontrola počas písania v editore) */
export async function checkSlugAction(slug: string): Promise<{ available: boolean; error?: ActionError }> {
  await requirePlatformHost();
  const clean = String(slug ?? "").trim().toLowerCase();
  const problem = slugError(clean);
  if (problem) return { available: false, error: problem };
  return { available: !(await getCountdown(clean)) };
}

/** Voľný odkaz odvodený z mien (`ema-adam`, `ema-adam-2`, …). */
async function freeSlug(base: string): Promise<string> {
  const root = base.length >= 3 ? base.slice(0, 34) : `svadba-${base || "odpocet"}`.slice(0, 34);
  for (let i = 0; i < 6; i++) {
    const candidate = i === 0 ? root : `${root}-${i === 1 ? new Date().getFullYear() : Math.random().toString(36).slice(2, 6)}`;
    if (!RESERVED.has(candidate) && !(await getCountdown(candidate))) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}

export async function createCountdownAction(
  input: unknown,
  wantedSlug: string,
): Promise<Result<{ slug: string; token: string }>> {
  await requirePlatformHost();
  await getCustomTemplates(); // aby parseData poznal aj vlastné šablóny
  const parsed = parseData(input);
  if (!parsed.ok) return parsed;
  const data = parsed.data;

  const ip = await clientIp();
  const rateKey = `countdown-create:${ip}`;
  if (await isRateLimited(rateKey, MAX_CREATES_PER_HOUR)) return { ok: false, error: "rate" };

  let slug = String(wantedSlug ?? "").trim().toLowerCase();
  if (slug) {
    const problem = slugError(slug);
    if (problem) return { ok: false, error: problem };
    if (await getCountdown(slug)) return { ok: false, error: "slugTaken" };
  } else {
    slug = await freeSlug(suggestSlug(data));
  }

  const { token, hash } = newEditToken();
  try {
    await db.insert(countdowns).values({
      slug,
      editTokenHash: hash,
      eventAt: eventInstant(data.date, data.time, data.timeZone),
      data,
      imageUrl: data.image,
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
  const parsed = parseData(input);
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

  if (row.imageUrl && row.imageUrl !== data.image) await deleteBlob(row.imageUrl);
  return { ok: true };
}

export async function deleteCountdownAction(slug: string, token: string): Promise<Result<object>> {
  await requirePlatformHost();
  const row = await getCountdown(String(slug ?? ""));
  if (!row || !tokenMatches(row, token)) return { ok: false, error: "forbidden" };
  await db.delete(countdowns).where(eq(countdowns.id, row.id));
  await deleteBlob(row.imageUrl);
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
