import { createHash, randomBytes } from "node:crypto";

import { and, eq, gt, isNull, lt, ne } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { db } from "@/db";
import {
  loginTokens,
  passwordResets,
  sessions,
  users,
  weddingMembers,
  type User,
  type Wedding,
} from "@/db/schema";

import { isPublished } from "./billing";

import { hashPassword, verifyPassword } from "./password";
import { RATE_LIMIT_MESSAGE, clearFailures, isRateLimited, recordFailure } from "./rate-limit";
import { getWedding, isPlatformHost, requireWedding } from "./wedding";

/**
 * Auth model:
 *
 *   admin → plný prístup k administrácii svadby (rola owner/admin v
 *           `wedding_members`)
 *   dj    → iba music admin akcie (rola dj, alebo DJ heslo svadby)
 *   null  → verejný návštevník (home, confirmation, /music len na čítanie)
 *
 * Prihlásenie = riadok v `sessions` viazaný na jednu svadbu. Cookie nesie
 * náhodný token, v DB je iba jeho SHA-256. Cookie je httpOnly a viazaná
 * na host, takže prihlásenie na jednej svadbe neplatí na inej.
 *
 * Na hlavnej doméne je session bez svadby (`weddingId` NULL) — iba účet
 * (/moje-svadby). Do administrácie svadby sa z nej prechádza jednorazovým
 * tokenom (`createLoginToken` → app/prechod/route.ts).
 */

export type Role = "admin" | "dj";

export const SESSION_COOKIE = "wedding_session";
const SESSION_DAYS = 30;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Vytvorí session pre svadbu a nastaví cookie. `userId = null` = DJ
 * prihlásený DJ heslom, `weddingId = null` = účet na hlavnej doméne.
 * Volať iba zo server actions / route handlerov.
 */
export async function startSession(weddingId: number | null, userId: number | null): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  // Upratovanie vypršaných prihlásení a odkazov (inak by v DB ostávali navždy).
  const now = new Date();
  await Promise.all([
    db.delete(sessions).where(lt(sessions.expiresAt, now)),
    db.delete(loginTokens).where(lt(loginTokens.expiresAt, now)),
    db.delete(passwordResets).where(lt(passwordResets.expiresAt, now)),
  ]);
  await db.insert(sessions).values({ id: hashToken(token), weddingId, userId, expiresAt });

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** Zruší aktuálnu session v DB aj cookie. */
export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
  store.delete(SESSION_COOKIE);
}

/** Zruší ostatné prihlásenia používateľa (napr. po zmene hesla), aktuálne nechá. */
export async function endOtherSessions(userId: number): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const current = token ? hashToken(token) : "";
  await db.delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.id, current)));
}

/**
 * Platná session aktuálnej svadby, na hlavnej doméne session účtu
 * (raz za request).
 */
const getSession = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const wedding = await getWedding();
  if (!wedding && !(await isPlatformHost())) return null;
  const [session] = await db
    .select()
    .from(sessions)
    .where(
      and(
        eq(sessions.id, hashToken(token)),
        wedding ? eq(sessions.weddingId, wedding.id) : isNull(sessions.weddingId),
        gt(sessions.expiresAt, new Date()),
      ),
    );
  return session ?? null;
});

/** Prihlásený používateľ (DJ prihlásený DJ heslom účet nemá → null). */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const session = await getSession();
  if (!session?.userId) return null;
  const [user] = await db.select().from(users).where(eq(users.id, session.userId));
  return user ?? null;
});

/**
 * Rola prihláseného v aktuálnej svadbe. Členstvo sa číta pri každom
 * requeste, takže odobratie člena platí hneď, aj s otvorenou session.
 *
 * Toto je **jediný zdroj pravdy** o tom, kto je prihlásený. Volaj zo
 * server components a server actions; proxy.ts kontroluje iba to, či
 * cookie existuje (bez DB).
 */
export const getCurrentRole = cache(async (): Promise<Role | null> => {
  const session = await getSession();
  if (!session?.weddingId) return null;
  if (!session.userId) return "dj";
  const [member] = await db
    .select({ role: weddingMembers.role })
    .from(weddingMembers)
    .where(
      and(eq(weddingMembers.weddingId, session.weddingId), eq(weddingMembers.userId, session.userId)),
    );
  if (!member) return null;
  return member.role === "dj" ? "dj" : "admin";
});

/**
 * Vyhodí Error ak volajúci nie je admin a vráti ID svadby, s ktorou
 * pracuje (podľa hostu, viď app/lib/wedding.ts). Volaj na začiatku každej
 * admin server action / načítania admin dát a ID použi v každom dotaze.
 */
export async function requireAdmin(): Promise<number> {
  const role = await getCurrentRole();
  if (role !== "admin") {
    throw new Error("Nemáš oprávnenie na túto akciu (vyžaduje sa admin).");
  }
  return (await requireWedding()).id;
}

/**
 * Pre admin stránky (server components): kto nie je admin tejto svadby,
 * ide na prihlásenie namiesto chybovej stránky. Vracia ID svadby.
 */
export async function requireAdminPage(): Promise<number> {
  if ((await getCurrentRole()) !== "admin") redirect("/login");
  return (await requireWedding()).id;
}

/**
 * Admin aj DJ. Používa sa pre music admin akcie — DJ smie meniť statusy
 * pesničiek, admin smie navyše všetko ostatné. Vracia ID svadby.
 */
export async function requireAdminOrDj(): Promise<number> {
  const role = await getCurrentRole();
  if (role !== "admin" && role !== "dj") {
    throw new Error("Nemáš oprávnenie na túto akciu (vyžaduje sa admin alebo DJ).");
  }
  return (await requireWedding()).id;
}

/**
 * Smie aktuálny návštevník vidieť obsah svadby? Nezaplatenú svadbu
 * (pri zapnutom predaji, app/lib/billing.ts) vidia iba jej členovia.
 */
export async function canViewWedding(wedding: Pick<Wedding, "paidAt" | "hidden">): Promise<boolean> {
  return isPublished(wedding) || (await getCurrentRole()) !== null;
}

/**
 * Ako `requireWedding`, ale pre akcie hostí (RSVP, playlist, fotky) —
 * nezverejnená svadba ich neprijíma.
 */
export async function requireGuestWedding(): Promise<Wedding> {
  const wedding = await requireWedding();
  if (!(await canViewWedding(wedding))) throw new Error("Táto stránka ešte nie je zverejnená.");
  return wedding;
}

/** Pre stránky účtu na hlavnej doméne: neprihlásený ide na /login. */
export async function requireAccountPage(nextPath: string): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return user;
}

/** Pre server actions účtu na hlavnej doméne. */
export async function requireAccount(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Nie si prihlásený.");
  return user;
}

/**
 * Hash na porovnanie, keď e-mail neexistuje — overenie hesla tak trvá
 * rovnako dlho a podľa času odpovede sa nedá zistiť, ktoré e-maily
 * máme v DB.
 */
let dummyHash: Promise<string> | null = null;

/**
 * Overí e-mail a heslo (s limitom neúspešných pokusov). Spoločné pre
 * prihlásenie do svadby aj do účtu na hlavnej doméne.
 */
export async function verifyCredentials(
  email: string,
  password: string,
): Promise<{ ok: true; user: User } | { ok: false; error: string }> {
  const normalized = String(email ?? "").trim().toLowerCase();
  if (!normalized || !password) return { ok: false, error: "Zadaj e-mail aj heslo." };

  const limitKey = `login:${normalized}`;
  if (await isRateLimited(limitKey)) return { ok: false, error: RATE_LIMIT_MESSAGE };

  const [user] = await db.select().from(users).where(eq(users.email, normalized));
  dummyHash ??= hashPassword("timing-equalizer");
  const valid = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
  if (!user || !valid) {
    await recordFailure(limitKey);
    return { ok: false, error: "Nesprávny e-mail alebo heslo." };
  }
  await clearFailures(limitKey);
  return { ok: true, user };
}

const LOGIN_TOKEN_MS = 60 * 1000;

/** Jednorazový token na prechod z hlavnej domény do administrácie svadby. */
export async function createLoginToken(weddingId: number, userId: number): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db.insert(loginTokens).values({
    id: hashToken(token),
    weddingId,
    userId,
    expiresAt: new Date(Date.now() + LOGIN_TOKEN_MS),
  });
  return token;
}

/**
 * Použije token (zmaže ho, takže platí iba raz) a vráti ID používateľa,
 * ak je platný pre danú svadbu.
 */
export async function consumeLoginToken(weddingId: number, token: string): Promise<number | null> {
  const [row] = await db
    .delete(loginTokens)
    .where(
      and(
        eq(loginTokens.id, hashToken(token)),
        eq(loginTokens.weddingId, weddingId),
        gt(loginTokens.expiresAt, new Date()),
      ),
    )
    .returning({ userId: loginTokens.userId });
  return row?.userId ?? null;
}

/**
 * Admin celej platformy (napr. /odpocet/admin) — prihlásený účet na hlavnej
 * doméne, ktorého e-mail je v `PLATFORM_ADMIN_EMAILS` (čiarkou oddelené).
 */
export function isPlatformAdmin(user: Pick<User, "email"> | null): boolean {
  if (!user) return false;
  const allowed = (process.env.PLATFORM_ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(user.email.toLowerCase());
}

/** Pre stránky platformového adminu: neprihlásený → login, cudzí → 404. */
export async function requirePlatformAdminPage(nextPath: string): Promise<User> {
  if (!(await isPlatformHost())) notFound();
  const user = await requireAccountPage(nextPath);
  if (!isPlatformAdmin(user)) notFound();
  return user;
}

/** Pre server actions platformového adminu. */
export async function requirePlatformAdmin(): Promise<User> {
  if (!(await isPlatformHost())) throw new Error("Nepovolené.");
  const user = await getCurrentUser();
  if (!isPlatformAdmin(user)) throw new Error("Nepovolené.");
  return user!;
}
