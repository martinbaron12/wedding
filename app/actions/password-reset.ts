"use server";

import { createHash, randomBytes } from "node:crypto";

import { and, eq, gt } from "drizzle-orm";
import { headers } from "next/headers";
import { after } from "next/server";

import { startSession } from "@/app/lib/auth";
import { esc, sendEmail } from "@/app/lib/email";
import { hashPassword, passwordProblem } from "@/app/lib/password";
import { RATE_LIMIT_MESSAGE, isRateLimited, recordFailure } from "@/app/lib/rate-limit";
import { platformOrigin, requirePlatformHost } from "@/app/lib/wedding";
import { db } from "@/db";
import { passwordResets, sessions, users } from "@/db/schema";

/**
 * Zabudnuté heslo (hlavná doména): /zabudnute-heslo pošle e-mail
 * s odkazom /nove-heslo?t=…, ten nastaví nové heslo, odhlási všetky
 * zariadenia a rovno prihlási do účtu.
 *
 * Odpoveď na žiadosť je vždy rovnaká, aby sa nedalo zistiť, či e-mail
 * máme v DB.
 */

const RESET_MS = 60 * 60 * 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}

export async function requestPasswordReset(
  email: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  await requirePlatformHost();
  const normalized = String(email ?? "").trim().toLowerCase();
  if (!normalized || normalized.length > 255) return { ok: false, error: "Zadaj e-mail." };

  // Max. 5 žiadostí za 15 minút na e-mail aj na IP (ochrana pred spamom).
  const keys = [`reset:${normalized}`, `reset-ip:${await clientIp()}`];
  for (const key of keys) {
    if (await isRateLimited(key)) return { ok: false, error: RATE_LIMIT_MESSAGE };
  }
  await Promise.all(keys.map(recordFailure));

  const [user] = await db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(users)
    .where(eq(users.email, normalized));
  if (!user) return { ok: true };

  const token = randomBytes(32).toString("base64url");
  await db.insert(passwordResets).values({
    id: hashToken(token),
    userId: user.id,
    expiresAt: new Date(Date.now() + RESET_MS),
  });
  const url = `${await platformOrigin()}/nove-heslo?t=${encodeURIComponent(token)}`;

  after(() =>
    sendEmail({
      to: user.email,
      subject: "Obnovenie hesla",
      paragraphs: [
        `Ahoj${user.name ? ` ${esc(user.name)}` : ""},`,
        "dostali sme žiadosť o nastavenie nového hesla k tvojmu účtu. Odkaz platí 1 hodinu.",
        "Ak si o obnovenie nežiadal(a), tento e-mail ignoruj — heslo ostane bez zmeny.",
      ],
      button: { label: "Nastaviť nové heslo", url },
    }),
  );
  return { ok: true };
}

/** Je odkaz ešte platný? (Na zobrazenie formulára alebo chybovej hlášky.) */
export async function resetTokenValid(token: string): Promise<boolean> {
  if (!token) return false;
  const [row] = await db
    .select({ id: passwordResets.id })
    .from(passwordResets)
    .where(and(eq(passwordResets.id, hashToken(token)), gt(passwordResets.expiresAt, new Date())));
  return Boolean(row);
}

export async function resetPassword(
  token: string,
  password: string,
): Promise<{ ok: true; redirectTo: string } | { ok: false; error: string }> {
  await requirePlatformHost();
  const problem = passwordProblem(String(password ?? ""));
  if (problem) return { ok: false, error: problem };

  // Zmazaním token zároveň spotrebujeme — platí iba raz.
  const [row] = await db
    .delete(passwordResets)
    .where(
      and(eq(passwordResets.id, hashToken(String(token ?? ""))), gt(passwordResets.expiresAt, new Date())),
    )
    .returning({ userId: passwordResets.userId });
  if (!row) {
    return { ok: false, error: "Odkaz už neplatí. Požiadaj o nový." };
  }

  await db.update(users).set({ passwordHash: await hashPassword(password) }).where(eq(users.id, row.userId));
  // Odhlásiť všetky zariadenia a zrušiť ostatné odkazy na obnovenie.
  await db.delete(sessions).where(eq(sessions.userId, row.userId));
  await db.delete(passwordResets).where(eq(passwordResets.userId, row.userId));

  await startSession(null, row.userId);
  return { ok: true, redirectTo: "/moje-svadby" };
}
