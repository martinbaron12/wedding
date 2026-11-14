"use server";

import { and, count, eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import {
  createLoginToken,
  requireAccount,
  startSession,
  verifyCredentials,
} from "@/app/lib/auth";
import { createWeddingCheckout, sellingEnabled } from "@/app/lib/billing";
import { seedDefaultCategories } from "@/app/lib/guest-categories-server";
import { hashPassword, passwordProblem } from "@/app/lib/password";
import { RATE_LIMIT_MESSAGE, isRateLimited, recordFailure } from "@/app/lib/rate-limit";
import { slugProblem } from "@/app/lib/slug";
import { platformOrigin, requirePlatformHost, weddingOrigin } from "@/app/lib/wedding";
import { db } from "@/db";
import { users, weddingMembers, weddings } from "@/db/schema";

/**
 * Účty na hlavnej doméne: registrácia, prihlásenie, zakladanie svadieb
 * a prechod do administrácie svadby (subdoména má vlastné cookies, preto
 * jednorazový token, viď app/prechod/route.ts).
 */

type Result = { ok: true; redirectTo: string } | { ok: false; error: string };

/** Koľko svadieb smie jeden účet založiť (ochrana pred zneužitím). */
const MAX_OWNED_WEDDINGS = 5;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}

/** Iba relatívne cesty na hlavnej doméne (žiadne externé / protocol-relative URL). */
function safeNext(path: string | undefined): string {
  if (path && path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\")) {
    return path;
  }
  return "/moje-svadby";
}

export async function accountLoginAction(
  email: string,
  password: string,
  nextPath?: string,
): Promise<Result> {
  await requirePlatformHost();
  const result = await verifyCredentials(email, password);
  if (!result.ok) return result;
  await startSession(null, result.user.id);
  return { ok: true, redirectTo: safeNext(nextPath) };
}

export async function registerAction(
  name: string,
  email: string,
  password: string,
): Promise<Result> {
  await requirePlatformHost();
  const normalized = String(email ?? "").trim().toLowerCase();
  const cleanName = String(name ?? "").trim().slice(0, 255);
  if (!EMAIL_RE.test(normalized) || normalized.length > 255) {
    return { ok: false, error: "Zadaj platný e-mail." };
  }
  const problem = passwordProblem(String(password ?? ""));
  if (problem) return { ok: false, error: problem };

  // Počíta každú registráciu z IP — max. 5 účtov za 15 minút.
  const limitKey = `register:${await clientIp()}`;
  if (await isRateLimited(limitKey)) return { ok: false, error: RATE_LIMIT_MESSAGE };

  const [user] = await db
    .insert(users)
    .values({ email: normalized, name: cleanName, passwordHash: await hashPassword(password) })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });
  if (!user) {
    return { ok: false, error: "Účet s týmto e-mailom už existuje. Prihlás sa." };
  }
  await recordFailure(limitKey);

  await startSession(null, user.id);
  return { ok: true, redirectTo: "/moje-svadby" };
}

/**
 * Založí svadbu, prihláseného urobí jej vlastníkom a pošle ho do jej
 * administrácie. Pri chybe vráti hlášku (úspech = redirect).
 */
export async function createWeddingAction(
  name: string,
  slug: string,
): Promise<{ ok: false; error: string }> {
  await requirePlatformHost();
  const user = await requireAccount();
  const cleanName = String(name ?? "").trim();
  const cleanSlug = String(slug ?? "").trim().toLowerCase();
  if (!cleanName || cleanName.length > 255) {
    return { ok: false, error: "Zadaj názov svadby (napr. „Peťka & Maťko“)." };
  }
  const slugError = slugProblem(cleanSlug);
  if (slugError) return { ok: false, error: slugError };

  const [{ owned }] = await db
    .select({ owned: count() })
    .from(weddingMembers)
    .where(and(eq(weddingMembers.userId, user.id), eq(weddingMembers.role, "owner")));
  if (owned >= MAX_OWNED_WEDDINGS) {
    return { ok: false, error: `Jeden účet môže založiť najviac ${MAX_OWNED_WEDDINGS} svadieb.` };
  }

  // Svadba aj vlastník jedným príkazom — neon-http nemá transakcie.
  const { rows } = await db.execute<{ id: number }>(sql`
    WITH w AS (
      INSERT INTO ${weddings} (slug, name) VALUES (${cleanSlug}, ${cleanName})
      ON CONFLICT (slug) DO NOTHING
      RETURNING id
    )
    INSERT INTO ${weddingMembers} (wedding_id, user_id, role)
    SELECT id, ${user.id}, 'owner' FROM w
    RETURNING wedding_id AS id
  `);
  if (!rows[0]) return { ok: false, error: "Táto adresa je už obsadená, vyber si inú." };
  await seedDefaultCategories(rows[0].id);

  redirect(await adminHandoffUrl(rows[0].id, cleanSlug, user.id));
}

/** Prechod z /moje-svadby do administrácie svadby, ktorej je používateľ členom. */
export async function openWeddingAction(weddingId: number): Promise<void> {
  await requirePlatformHost();
  const user = await requireAccount();
  const [row] = await db
    .select({ slug: weddings.slug })
    .from(weddingMembers)
    .innerJoin(weddings, eq(weddings.id, weddingMembers.weddingId))
    .where(and(eq(weddingMembers.weddingId, weddingId), eq(weddingMembers.userId, user.id)));
  if (!row) throw new Error("K tejto svadbe nemáš prístup.");

  redirect(await adminHandoffUrl(weddingId, row.slug, user.id));
}

/**
 * Zaplatenie (zverejnenie) svadby — presmeruje na Stripe Checkout.
 * Platiť smie vlastník alebo organizátor svadby. Svadbu označí ako
 * zaplatenú až webhook / návrat z platby (app/lib/billing.ts).
 */
export async function startCheckoutAction(weddingId: number): Promise<void> {
  await requirePlatformHost();
  const user = await requireAccount();
  if (!sellingEnabled()) throw new Error("Platby nie sú zapnuté.");

  const [row] = await db
    .select({
      id: weddings.id,
      slug: weddings.slug,
      name: weddings.name,
      paidAt: weddings.paidAt,
      role: weddingMembers.role,
    })
    .from(weddingMembers)
    .innerJoin(weddings, eq(weddings.id, weddingMembers.weddingId))
    .where(and(eq(weddingMembers.weddingId, weddingId), eq(weddingMembers.userId, user.id)));
  if (!row || row.role === "dj") throw new Error("K tejto svadbe nemáš prístup.");
  if (row.paidAt) redirect("/moje-svadby");

  redirect(
    await createWeddingCheckout({
      wedding: row,
      userId: user.id,
      email: user.email,
      returnOrigin: await platformOrigin(),
    }),
  );
}

async function adminHandoffUrl(weddingId: number, slug: string, userId: number): Promise<string> {
  const token = await createLoginToken(weddingId, userId);
  return `${await weddingOrigin(slug)}/prechod?t=${encodeURIComponent(token)}`;
}
