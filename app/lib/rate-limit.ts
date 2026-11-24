import { eq, lt, sql } from "drizzle-orm";

import { db } from "@/db";
import { loginAttempts } from "@/db/schema";

/**
 * Jednoduchý limit neúspešných pokusov (prihlásenie, DJ heslo) v DB —
 * na serverless nemáme zdieľanú pamäť. Po `MAX_FAILURES` chybách v okne
 * `WINDOW_MS` je kľúč zablokovaný, kým okno nevyprší.
 */
const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const RATE_LIMIT_MESSAGE = "Príliš veľa pokusov. Skús to znova o 15 minút.";

export async function isRateLimited(key: string, max = MAX_FAILURES): Promise<boolean> {
  const [row] = await db.select().from(loginAttempts).where(eq(loginAttempts.key, key));
  return Boolean(row && row.resetAt > new Date() && row.count >= max);
}

/** Zaznamená neúspešný pokus (po vypršaní okna začne počítať odznova). */
export async function recordFailure(key: string, windowMs = WINDOW_MS): Promise<void> {
  // Upratovanie: staré záznamy (obsahujú aj IP) nedržíme dlhšie, než treba
  // (sľubuje to /ochrana-osobnych-udajov).
  await db.delete(loginAttempts).where(lt(loginAttempts.resetAt, new Date(Date.now() - DAY_MS)));
  const resetAt = new Date(Date.now() + windowMs);
  await db
    .insert(loginAttempts)
    .values({ key, count: 1, resetAt })
    .onConflictDoUpdate({
      target: loginAttempts.key,
      set: {
        count: sql`CASE WHEN ${loginAttempts.resetAt} > now() THEN ${loginAttempts.count} + 1 ELSE 1 END`,
        resetAt: sql`CASE WHEN ${loginAttempts.resetAt} > now() THEN ${loginAttempts.resetAt} ELSE ${resetAt.toISOString()}::timestamptz END`,
      },
    });
}

export async function clearFailures(key: string): Promise<void> {
  await db.delete(loginAttempts).where(eq(loginAttempts.key, key));
}
