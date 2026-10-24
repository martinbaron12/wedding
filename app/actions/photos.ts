"use server";

import { randomBytes } from "node:crypto";

import { del } from "@vercel/blob";
import { and, count, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/app/lib/auth";
import { MAX_GUEST_PHOTOS, type GalleryPhoto, type GuestIdentity } from "@/app/lib/photos";
import {
  findInvitationByCode,
  isOwnBlobUrl,
  photoBlobUrls,
  photoCodeLimitKey,
  photoKeyValid,
  resolveGuestUploader,
  toGalleryPhoto,
} from "@/app/lib/photos-server";
import { RATE_LIMIT_MESSAGE, isRateLimited, recordFailure } from "@/app/lib/rate-limit";
import { requireWedding } from "@/app/lib/wedding";
import { db } from "@/db";
import { photoAlbums, photos, weddings } from "@/db/schema";

/** Fotogaléria (/fotky): nahrávanie hosťami aj adminom, správa albumov. */

const MAX_ALBUMS = 50;

function revalidate() {
  revalidatePath("/fotky");
}

function cleanAlbumName(name: string): string {
  const s = String(name ?? "").trim().slice(0, 80);
  if (!s) throw new Error("Zadaj názov albumu.");
  return s;
}

/** Zmaže súbory z Blobu; chyba úložiska nesmie zablokovať zmazanie záznamu. */
async function deleteBlobs(urls: string[]) {
  if (urls.length === 0) return;
  try {
    await del(urls);
  } catch (err) {
    console.error("Mazanie z Blobu zlyhalo", err);
  }
}

/* ── Hosť ─────────────────────────────────────────────────────────── */

/** Overí kód z pozvánky pred nahrávaním — vráti meno pozvánky. */
export async function checkPhotoCode(
  code: string,
): Promise<{ ok: true; name: string } | { ok: false; error: string }> {
  const { id: weddingId } = await requireWedding();
  const limitKey = await photoCodeLimitKey(weddingId);
  if (await isRateLimited(limitKey)) return { ok: false, error: RATE_LIMIT_MESSAGE };
  const inv = await findInvitationByCode(weddingId, code);
  if (!inv) {
    await recordFailure(limitKey);
    return { ok: false, error: "Tento kód nepoznáme. Skontroluj ho na pozvánke." };
  }
  return { ok: true, name: inv.name };
}

export async function checkPhotoKey(key: string): Promise<boolean> {
  const { id: weddingId } = await requireWedding();
  return photoKeyValid(weddingId, String(key ?? ""));
}

export type RegisterPhotoInput = {
  url: string;
  thumbUrl: string;
  originalUrl?: string | null;
  width: number | null;
  height: number | null;
} & ({ kind: "official"; albumId: number } | { kind: "guest"; identity: GuestIdentity });

/**
 * Po nahratí súborov do Blobu zapíše fotku do DB. Oprávnenie sa overuje
 * znova (token na upload sám o sebe nič nezapíše).
 */
export async function registerPhoto(input: RegisterPhotoInput): Promise<GalleryPhoto> {
  const { id: weddingId } = await requireWedding();
  const kind = input.kind;

  let values: Pick<typeof photos.$inferInsert, "albumId" | "uploaderName" | "invitationId">;
  if (kind === "official") {
    await requireAdmin();
    const [album] = await db
      .select({ id: photoAlbums.id })
      .from(photoAlbums)
      .where(and(eq(photoAlbums.weddingId, weddingId), eq(photoAlbums.id, Number(input.albumId))));
    if (!album) throw new Error("Album neexistuje.");
    values = { albumId: album.id, uploaderName: null, invitationId: null };
  } else if (kind === "guest") {
    const uploader = await resolveGuestUploader(weddingId, input.identity);
    const [{ n }] = await db
      .select({ n: count() })
      .from(photos)
      .where(and(eq(photos.weddingId, weddingId), eq(photos.kind, "guest")));
    if (n >= MAX_GUEST_PHOTOS) throw new Error("Galéria hostí je plná.");
    values = { albumId: null, ...uploader };
  } else {
    throw new Error("Neplatná fotka.");
  }

  const original = kind === "official" ? (input.originalUrl ?? null) : null;
  if (
    !isOwnBlobUrl(input.url, weddingId, kind) ||
    !isOwnBlobUrl(input.thumbUrl, weddingId, kind) ||
    (original !== null && !isOwnBlobUrl(original, weddingId, kind))
  ) {
    throw new Error("Neplatný súbor fotky.");
  }
  const dim = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 && (v as number) < 100000 ? (v as number) : null);

  const [row] = await db
    .insert(photos)
    .values({
      weddingId,
      kind,
      ...values,
      url: input.url,
      thumbUrl: input.thumbUrl,
      originalUrl: original,
      width: dim(input.width),
      height: dim(input.height),
    })
    .returning();
  revalidate();
  return toGalleryPhoto(row);
}

/* ── Admin ────────────────────────────────────────────────────────── */

export async function createAlbum(name: string): Promise<{ id: number; name: string }> {
  const weddingId = await requireAdmin();
  const [{ n, maxOrder }] = await db
    .select({ n: count(), maxOrder: sql<number>`COALESCE(MAX(${photoAlbums.orderIndex}), -1)` })
    .from(photoAlbums)
    .where(eq(photoAlbums.weddingId, weddingId));
  if (n >= MAX_ALBUMS) throw new Error(`Najviac ${MAX_ALBUMS} albumov.`);
  const [row] = await db
    .insert(photoAlbums)
    .values({ weddingId, name: cleanAlbumName(name), orderIndex: Number(maxOrder) + 1 })
    .returning({ id: photoAlbums.id, name: photoAlbums.name });
  revalidate();
  return row;
}

export async function renameAlbum(id: number, name: string): Promise<void> {
  const weddingId = await requireAdmin();
  await db
    .update(photoAlbums)
    .set({ name: cleanAlbumName(name) })
    .where(and(eq(photoAlbums.weddingId, weddingId), eq(photoAlbums.id, id)));
  revalidate();
}

/** Nové poradie albumov — ID zľava doprava, jedným UPDATE. */
export async function reorderAlbums(orderedIds: number[]): Promise<void> {
  const weddingId = await requireAdmin();
  if (orderedIds.length === 0) return;
  const cases = sql.join(
    orderedIds.map((id, idx) => sql`WHEN ${photoAlbums.id} = ${id} THEN ${idx}`),
    sql` `,
  );
  await db
    .update(photoAlbums)
    .set({ orderIndex: sql`CASE ${cases} ELSE ${photoAlbums.orderIndex} END` })
    .where(and(eq(photoAlbums.weddingId, weddingId), inArray(photoAlbums.id, orderedIds)));
  revalidate();
}

/** Zmaže album aj s jeho fotkami (aj súbory v Blobe). */
export async function deleteAlbum(id: number): Promise<void> {
  const weddingId = await requireAdmin();
  const rows = await db
    .select({ url: photos.url, thumbUrl: photos.thumbUrl, originalUrl: photos.originalUrl })
    .from(photos)
    .where(and(eq(photos.weddingId, weddingId), eq(photos.albumId, id)));
  await db.delete(photoAlbums).where(and(eq(photoAlbums.weddingId, weddingId), eq(photoAlbums.id, id)));
  await deleteBlobs(rows.flatMap(photoBlobUrls));
  revalidate();
}

export async function setPhotoHidden(id: number, hidden: boolean): Promise<void> {
  const weddingId = await requireAdmin();
  await db
    .update(photos)
    .set({ hidden: Boolean(hidden) })
    .where(and(eq(photos.weddingId, weddingId), eq(photos.id, id)));
  revalidate();
}

/** Presun oficiálnej fotky do iného albumu. */
export async function movePhoto(id: number, albumId: number): Promise<void> {
  const weddingId = await requireAdmin();
  const [album] = await db
    .select({ id: photoAlbums.id })
    .from(photoAlbums)
    .where(and(eq(photoAlbums.weddingId, weddingId), eq(photoAlbums.id, albumId)));
  if (!album) throw new Error("Album neexistuje.");
  await db
    .update(photos)
    .set({ albumId: album.id })
    .where(and(eq(photos.weddingId, weddingId), eq(photos.id, id), eq(photos.kind, "official")));
  revalidate();
}

export async function deletePhoto(id: number): Promise<void> {
  const weddingId = await requireAdmin();
  const [row] = await db
    .delete(photos)
    .where(and(eq(photos.weddingId, weddingId), eq(photos.id, id)))
    .returning({ url: photos.url, thumbUrl: photos.thumbUrl, originalUrl: photos.originalUrl });
  if (row) await deleteBlobs(photoBlobUrls(row));
  revalidate();
}

/** Nový QR odkaz — starý (vytlačený) prestane platiť. */
export async function regeneratePhotoKey(): Promise<void> {
  const weddingId = await requireAdmin();
  await db
    .update(weddings)
    .set({ photoKey: randomBytes(12).toString("base64url") })
    .where(eq(weddings.id, weddingId));
  revalidate();
}
