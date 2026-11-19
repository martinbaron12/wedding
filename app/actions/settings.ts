"use server";

import { del } from "@vercel/blob";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { endOtherSessions, getCurrentUser, requireAdmin } from "@/app/lib/auth";
import { pageImageUrls, sanitizePage } from "@/app/lib/page-blocks";
import { hashPassword, passwordProblem, verifyPassword } from "@/app/lib/password";
import { blobConfigured, isOwnBlobUrl } from "@/app/lib/photos-server";
import { platformOrigin, requireWedding, rootWeddingSlug } from "@/app/lib/wedding";
import { db } from "@/db";
import { mainPage, photos, sessions, users, weddingMembers, weddings } from "@/db/schema";

/**
 * Zmena vlastného hesla (/nastavenia). Ostatné prihlásenia tohto účtu
 * (iné zariadenia, iné svadby) sa zrušia — aktuálne ostane.
 */
export async function changePassword(current: string, next: string): Promise<void> {
  await requireAdmin();
  const user = await getCurrentUser();
  if (!user) throw new Error("Nie si prihlásený.");
  if (!(await verifyPassword(current, user.passwordHash))) {
    throw new Error("Súčasné heslo nesedí.");
  }
  const problem = passwordProblem(next);
  if (problem) throw new Error(problem);

  await db.update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, user.id));
  await endOtherSessions(user.id);
}

/**
 * Nastaví DJ heslo svadby, alebo ho zmaže (`null` = DJ prístup vypnutý).
 * Existujúce DJ prihlásenia sa vždy zrušia.
 */
export async function setDjPassword(password: string | null): Promise<void> {
  const weddingId = await requireAdmin();
  let hash: string | null = null;
  if (password !== null) {
    const problem = passwordProblem(password);
    if (problem) throw new Error(problem);
    hash = await hashPassword(password);
  }
  await db.update(weddings).set({ djPasswordHash: hash }).where(eq(weddings.id, weddingId));
  await db.delete(sessions).where(and(eq(sessions.weddingId, weddingId), isNull(sessions.userId)));
  revalidatePath("/nastavenia");
}

/**
 * Zapne/vypne e-maily o potvrdení účasti hostí — iba pre prihláseného
 * organizátora v tejto svadbe (ostatní organizátori majú vlastné nastavenie).
 */
export async function setRsvpNotifications(enabled: boolean): Promise<void> {
  const weddingId = await requireAdmin();
  const user = await getCurrentUser();
  if (!user) throw new Error("Nie si prihlásený.");
  await db
    .update(weddingMembers)
    .set({ notifyRsvp: Boolean(enabled) })
    .where(and(eq(weddingMembers.weddingId, weddingId), eq(weddingMembers.userId, user.id)));
  revalidatePath("/nastavenia");
}

/**
 * Skryje svadbu pre verejnosť (aj zaplatenú) alebo ju znova zobrazí.
 * Hostia skrytej svadby vidia „Stránka sa pripravuje“, členovia všetko.
 */
export async function setWeddingHidden(hidden: boolean): Promise<void> {
  const weddingId = await requireAdmin();
  await db.update(weddings).set({ hidden: Boolean(hidden) }).where(eq(weddings.id, weddingId));
  revalidatePath("/", "layout");
}

/**
 * Natrvalo zmaže svadbu so všetkými dátami (hostia, pozvánky, playlist,
 * fotky…) — tabuľky majú `ON DELETE CASCADE`, súbory v Blobe zmažeme
 * podľa URL uložených v DB. Smie iba vlastník a musí potvrdiť adresu
 * (slug). Po zmazaní ide na /moje-svadby na platforme.
 */
export async function deleteWedding(confirmSlug: string): Promise<void> {
  const weddingId = await requireAdmin();
  const [wedding, user] = await Promise.all([requireWedding(), getCurrentUser()]);
  if (!user) throw new Error("Nie si prihlásený.");

  const [member] = await db
    .select({ role: weddingMembers.role })
    .from(weddingMembers)
    .where(and(eq(weddingMembers.weddingId, weddingId), eq(weddingMembers.userId, user.id)));
  if (member?.role !== "owner") throw new Error("Svadbu môže zmazať iba jej vlastník.");
  if (String(confirmSlug ?? "").trim().toLowerCase() !== wedding.slug) {
    throw new Error(`Pre potvrdenie napíš presne adresu svadby: ${wedding.slug}`);
  }
  const defaultSlug = process.env.DEFAULT_WEDDING_SLUG?.trim().toLowerCase();
  if (wedding.slug === rootWeddingSlug() || wedding.slug === defaultSlug) {
    throw new Error(
      "Táto svadba beží na vlastnej doméne (ROOT_WEDDING_SLUG / DEFAULT_WEDDING_SLUG) — nedá sa zmazať.",
    );
  }

  // Súbory zistíme ešte pred zmazaním záznamov.
  const [photoRows, [page]] = await Promise.all([
    db
      .select({ url: photos.url, thumbUrl: photos.thumbUrl, originalUrl: photos.originalUrl })
      .from(photos)
      .where(eq(photos.weddingId, weddingId)),
    db.select({ content: mainPage.content }).from(mainPage).where(eq(mainPage.weddingId, weddingId)),
  ]);
  const content = page ? sanitizePage(page.content) : null;
  const blobUrls = [
    ...photoRows.flatMap((p) => [p.url, p.thumbUrl, p.originalUrl]),
    ...(content ? pageImageUrls(content) : []),
  ].filter(
    (u): u is string =>
      isOwnBlobUrl(u, weddingId, "official") ||
      isOwnBlobUrl(u, weddingId, "guest") ||
      isOwnBlobUrl(u, weddingId, "page"),
  );

  // Zmaže aj členov, sessions, tokeny a všetky dáta svadby (CASCADE).
  await db.delete(weddings).where(eq(weddings.id, weddingId));

  if (blobConfigured() && blobUrls.length > 0) {
    try {
      for (let i = 0; i < blobUrls.length; i += 500) await del(blobUrls.slice(i, i + 500));
    } catch (err) {
      console.error("Mazanie súborov svadby z Blobu zlyhalo", err);
    }
  }

  redirect(`${await platformOrigin()}/moje-svadby`);
}
