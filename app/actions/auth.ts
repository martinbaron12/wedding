"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";

import { endSession, startSession, type Role } from "@/app/lib/auth";
import { hashPassword, verifyPassword } from "@/app/lib/password";
import {
  RATE_LIMIT_MESSAGE,
  clearFailures,
  isRateLimited,
  recordFailure,
} from "@/app/lib/rate-limit";
import { requireWedding } from "@/app/lib/wedding";
import { db } from "@/db";
import { users, weddingMembers } from "@/db/schema";

type LoginResult = { ok: true; role: Role; redirectTo: string } | { ok: false; error: string };

/**
 * Hash na porovnanie, keď e-mail neexistuje — overenie hesla tak trvá
 * rovnako dlho a podľa času odpovede sa nedá zistiť, ktoré e-maily
 * máme v DB.
 */
let dummyHash: Promise<string> | null = null;

/**
 * Prihlásenie organizátora (e-mail + heslo) do svadby aktuálnej domény.
 *
 * `redirect(...)` tu nevoláme — necháme to na klienta (router.push), aby
 * sa pri zlom hesle dala zobraziť chyba bez reloadu. `redirectTo` podľa
 * role: admin → /guests (alebo bezpečný `nextPath`), dj → /music.
 */
export async function loginAction(
  email: string,
  password: string,
  nextPath?: string,
): Promise<LoginResult> {
  const wedding = await requireWedding();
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

  const [member] = await db
    .select({ role: weddingMembers.role })
    .from(weddingMembers)
    .where(and(eq(weddingMembers.weddingId, wedding.id), eq(weddingMembers.userId, user.id)));
  if (!member) return { ok: false, error: "Tento účet nemá prístup k tejto svadbe." };

  await startSession(wedding.id, user.id);

  const role: Role = member.role === "dj" ? "dj" : "admin";
  const defaultForRole = role === "admin" ? "/guests" : "/music";
  const redirectTo = nextPath && isSafeNextPath(nextPath, role) ? nextPath : defaultForRole;
  return { ok: true, role, redirectTo };
}

/**
 * Prihlásenie DJ-a heslom svadby (nastavuje ho admin v /nastavenia).
 * DJ nemá účet — session bez používateľa, iba s rolou dj.
 */
export async function djLoginAction(password: string): Promise<LoginResult> {
  const wedding = await requireWedding();
  if (!wedding.djPasswordHash) {
    return { ok: false, error: "DJ prístup nie je zapnutý. Heslo nastaví organizátor." };
  }
  const limitKey = `dj:${wedding.id}`;
  if (await isRateLimited(limitKey)) return { ok: false, error: RATE_LIMIT_MESSAGE };

  if (!password || !(await verifyPassword(password, wedding.djPasswordHash))) {
    await recordFailure(limitKey);
    return { ok: false, error: "Nesprávne heslo." };
  }
  await clearFailures(limitKey);

  await startSession(wedding.id, null);
  return { ok: true, role: "dj", redirectTo: "/music" };
}

/**
 * Zruší session a presmeruje na home. Volá sa z tlačidla „Odhlásiť"
 * v admin pages a z DJ panelu.
 *
 * `redirect` tu voláme priamo (nie z klienta), aby po logoute bola nová
 * server-render stránka hneď bez cookie.
 */
export async function logoutAction(): Promise<never> {
  await endSession();
  redirect("/");
}

/**
 * Whitelist kontrola `next` parametra, aby sa dalo bezpečne presmerovať:
 *  - musí začínať "/" (žiadne externé URL)
 *  - nesmie začínať "//" ani "/\" (protocol-relative URL)
 *  - DJ nesmie ísť na admin-only cesty (iba /music a verejné stránky)
 */
function isSafeNextPath(path: string, role: Role): boolean {
  if (!path.startsWith("/")) return false;
  if (path.startsWith("//") || path.startsWith("/\\")) return false;

  if (role === "dj") {
    const adminOnly = ["/guests", "/invitations", "/seating", "/design", "/editor", "/nastavenia"];
    if (adminOnly.some((p) => path === p || path.startsWith(p + "/"))) {
      return false;
    }
  }
  return true;
}
