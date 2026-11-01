/**
 * Zdieľané typy a konštanty fotiek (klient aj server).
 */

import type { PhotoKind } from "@/db/schema";

/** Ako sa hosť preukáže pri nahrávaní — kódom z pozvánky alebo QR odkazom s menom. */
export type GuestIdentity =
  | { type: "code"; code: string }
  | { type: "key"; key: string; name: string };

/** Payload, ktorý klient posiela do /api/fotky/upload pri žiadosti o token. */
export type UploadPayload =
  | { kind: "official"; albumId: number }
  | { kind: "guest"; identity: GuestIdentity }
  /** Fotky hlavnej stránky (/editor) — mimo galérie. */
  | { kind: "page" };

/** Fotka tak, ako ju dostane galéria v prehliadači. */
export type GalleryPhoto = {
  id: number;
  kind: PhotoKind;
  albumId: number | null;
  url: string;
  thumbUrl: string;
  originalUrl: string | null;
  width: number | null;
  height: number | null;
  uploaderName: string | null;
  hidden: boolean;
  createdAt: string;
};

export type GalleryAlbum = { id: number; name: string };

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

/** Najviac fotiek od hostí na jednu svadbu (ochrana úložiska). */
export const MAX_GUEST_PHOTOS = 5000;

/** Cesta v Blobe — server overuje, že každý súbor patrí tejto svadbe a druhu fotky. */
export function blobPrefix(weddingId: number, kind: UploadPayload["kind"]): string {
  return `w${weddingId}/${kind}/`;
}

/** Odkaz, ktorý prehliadaču povie, aby súbor stiahol (namiesto otvorenia). */
export function downloadUrl(url: string): string {
  return `${url}${url.includes("?") ? "&" : "?"}download=1`;
}
