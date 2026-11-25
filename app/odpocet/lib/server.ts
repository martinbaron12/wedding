import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import { del } from "@vercel/blob";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";

import { db } from "@/db";
import { countdowns, type Countdown } from "@/db/schema";

import { parseCountdown } from "./custom";
import { isAllowedImage, type CountdownData } from "./designs";

/** Kľúč na úpravy (do odkazu) a jeho hash (do DB). */
export function newEditToken(): { token: string; hash: string } {
  const token = randomBytes(18).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function tokenMatches(row: Pick<Countdown, "editTokenHash">, token: string | null | undefined): boolean {
  if (!token || token.length > 64) return false;
  const a = Buffer.from(row.editTokenHash, "hex");
  const b = Buffer.from(hashToken(token), "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function getCountdown(slug: string): Promise<Countdown | null> {
  if (!/^[a-z0-9-]{1,63}$/.test(slug)) return null;
  const [row] = await db.select().from(countdowns).where(eq(countdowns.slug, slug));
  return row ?? null;
}

/** Uložené dáta prejdú znova validáciou (keby sa formát časom zmenil). */
export function countdownData(row: Countdown): CountdownData {
  const parsed = parseCountdown(row.data);
  if (parsed.ok) return parsed.data;
  // Nemalo by nastať — uložené dáta už raz validáciou prešli.
  return { ...(row.data as CountdownData) };
}

export async function deleteBlob(url: string | null | undefined): Promise<void> {
  if (!url || !isAllowedImage(url) || !process.env.BLOB_READ_WRITE_TOKEN) return;
  try {
    await del(url);
  } catch (err) {
    console.error("[odpocet] mazanie fotky zlyhalo", err);
  }
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}
