import { randomBytes } from "node:crypto";

import { and, asc, desc, eq, sql } from "drizzle-orm";
import { headers } from "next/headers";

import { db } from "@/db";
import { invitations, photoAlbums, photos, weddings, type Photo, type PhotoKind } from "@/db/schema";

import { RATE_LIMIT_MESSAGE, isRateLimited, recordFailure } from "./rate-limit";
import { blobPrefix, type GalleryAlbum, type GalleryPhoto, type GuestIdentity } from "./photos";

/** Je nastavené úložisko (Vercel Blob)? Bez neho sa nedá nahrávať. */
export function blobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export function toGalleryPhoto(p: Photo): GalleryPhoto {
  return {
    id: p.id,
    kind: p.kind,
    albumId: p.albumId,
    url: p.url,
    thumbUrl: p.thumbUrl,
    originalUrl: p.originalUrl,
    width: p.width,
    height: p.height,
    uploaderName: p.uploaderName,
    hidden: p.hidden,
    createdAt: p.createdAt.toISOString(),
  };
}

/** Albumy a fotky svadby; skryté fotky iba pre admina. */
export async function getGalleryData(
  weddingId: number,
  includeHidden: boolean,
): Promise<{ albums: GalleryAlbum[]; photos: GalleryPhoto[] }> {
  const [albumRows, photoRows] = await Promise.all([
    db
      .select({ id: photoAlbums.id, name: photoAlbums.name })
      .from(photoAlbums)
      .where(eq(photoAlbums.weddingId, weddingId))
      .orderBy(asc(photoAlbums.orderIndex), asc(photoAlbums.id)),
    db
      .select()
      .from(photos)
      .where(and(eq(photos.weddingId, weddingId), includeHidden ? undefined : eq(photos.hidden, false)))
      .orderBy(desc(photos.createdAt), desc(photos.id)),
  ]);
  return { albums: albumRows, photos: photoRows.map(toGalleryPhoto) };
}

/** Kľúč QR odkazu; pri prvom použití sa vytvorí. */
export async function getOrCreatePhotoKey(weddingId: number): Promise<string> {
  const [row] = await db.select({ key: weddings.photoKey }).from(weddings).where(eq(weddings.id, weddingId));
  if (row?.key) return row.key;
  const key = randomBytes(12).toString("base64url");
  // Ak by ho medzitým vytvoril iný request, ostane ten jeho.
  const [updated] = await db
    .update(weddings)
    .set({ photoKey: sql`COALESCE(${weddings.photoKey}, ${key})` })
    .where(eq(weddings.id, weddingId))
    .returning({ key: weddings.photoKey });
  return updated.key!;
}

export async function photoKeyValid(weddingId: number, key: string): Promise<boolean> {
  if (!key) return false;
  const [row] = await db.select({ key: weddings.photoKey }).from(weddings).where(eq(weddings.id, weddingId));
  return Boolean(row?.key) && row.key === key;
}

/** Pozvánka podľa kódu (bez ohľadu na veľkosť písmen) v danej svadbe. */
export async function findInvitationByCode(weddingId: number, code: string) {
  const normalized = String(code ?? "").trim().toUpperCase();
  if (!normalized) return null;
  const [inv] = await db
    .select({ id: invitations.id, name: invitations.name })
    .from(invitations)
    .where(and(eq(invitations.weddingId, weddingId), sql`upper(${invitations.inviteCode}) = ${normalized}`))
    .limit(1);
  return inv ?? null;
}

/** Kľúč limitu zlých kódov — rovnaký pre formulár aj žiadosť o token na upload. */
export async function photoCodeLimitKey(weddingId: number): Promise<string> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  return `photo-code:${weddingId}:${ip}`;
}

/**
 * Overí hosťa, ktorý chce nahrávať, a vráti, pod kým sa fotka uloží.
 * Vyhodí Error so správou pre hosťa.
 */
export async function resolveGuestUploader(
  weddingId: number,
  identity: GuestIdentity | undefined,
): Promise<{ invitationId: number | null; uploaderName: string }> {
  if (identity?.type === "code") {
    const limitKey = await photoCodeLimitKey(weddingId);
    if (await isRateLimited(limitKey)) throw new Error(RATE_LIMIT_MESSAGE);
    const inv = await findInvitationByCode(weddingId, identity.code);
    if (!inv) {
      await recordFailure(limitKey);
      throw new Error("Neznámy kód pozvánky.");
    }
    return { invitationId: inv.id, uploaderName: inv.name };
  }
  if (identity?.type === "key") {
    if (!(await photoKeyValid(weddingId, identity.key))) {
      throw new Error("Odkaz na nahrávanie už neplatí. Naskenuj nový QR kód.");
    }
    const name = String(identity.name ?? "").trim().slice(0, 120);
    if (!name) throw new Error("Napíš svoje meno.");
    return { invitationId: null, uploaderName: name };
  }
  throw new Error("Na nahrávanie zadaj kód z pozvánky.");
}

/** URL je verejný súbor z Vercel Blob v priečinku tejto svadby a druhu fotky? */
export function isOwnBlobUrl(url: unknown, weddingId: number, kind: PhotoKind | "page"): url is string {
  if (typeof url !== "string" || url.length > 1000) return false;
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      u.hostname.endsWith(".public.blob.vercel-storage.com") &&
      decodeURIComponent(u.pathname).startsWith(`/${blobPrefix(weddingId, kind)}`)
    );
  } catch {
    return false;
  }
}

/** Všetky súbory fotky v Blobe (na zmazanie). */
export function photoBlobUrls(p: Pick<Photo, "url" | "thumbUrl" | "originalUrl">): string[] {
  return [...new Set([p.url, p.thumbUrl, p.originalUrl].filter((u): u is string => Boolean(u)))];
}
