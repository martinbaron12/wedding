import { upload } from "@vercel/blob/client";

import { registerPhoto } from "@/app/actions/photos";
import { blobPrefix, type GalleryPhoto, type UploadPayload } from "@/app/lib/photos";

/** Zobrazovacia verzia (lightbox) a náhľad do mriežky. */
const DISPLAY_SIDE = 2560;
const THUMB_SIDE = 640;

type Variant = { blob: Blob; width: number; height: number };

/**
 * Dekóduje fotku v prehliadači (s otočením podľa EXIF) a vyrobí zmenšené
 * JPEG verzie. `null` = prehliadač formát nevie (napr. HEIC v Chrome na
 * počítači) — vtedy sa nahrá originál.
 */
async function makeVariants(file: File): Promise<{ display: Variant; thumb: Variant } | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return null;
  }
  try {
    const render = async (maxSide: number, quality: number): Promise<Variant> => {
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas nie je dostupný.");
      ctx.drawImage(bitmap, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (!blob) throw new Error("Fotku sa nepodarilo spracovať.");
      return { blob, width, height };
    };
    return { display: await render(DISPLAY_SIDE, 0.85), thumb: await render(THUMB_SIDE, 0.8) };
  } finally {
    bitmap.close();
  }
}

function extension(file: File): string {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return /^(jpe?g|png|webp|heic|heif)$/.test(ext) ? ext : "jpg";
}

export type UploadedFiles = {
  url: string;
  thumbUrl: string;
  originalUrl: string | null;
  width: number | null;
  height: number | null;
};

/**
 * Nahrá súbory jednej fotky priamo do Vercel Blob (token vydá
 * /api/fotky/upload) — bez záznamu do DB. Oficiálne fotky si nechajú
 * aj originál na stiahnutie.
 */
export async function uploadFiles(file: File, weddingId: number, payload: UploadPayload): Promise<UploadedFiles> {
  const base = `${blobPrefix(weddingId, payload.kind)}${crypto.randomUUID()}`;
  const options = {
    access: "public" as const,
    handleUploadUrl: "/api/fotky/upload",
    clientPayload: JSON.stringify(payload),
  };
  const put = async (suffix: string, body: Blob, ext: string) =>
    (await upload(`${base}-${suffix}.${ext}`, body, { ...options, multipart: body.size > 10 * 1024 * 1024 })).url;

  const variants = await makeVariants(file);
  let url: string;
  let thumbUrl: string;
  let originalUrl: string | null = null;

  if (variants) {
    [url, thumbUrl] = await Promise.all([
      put("display", variants.display.blob, "jpg"),
      put("thumb", variants.thumb.blob, "jpg"),
    ]);
    if (payload.kind === "official") originalUrl = await put("original", file, extension(file));
  } else {
    url = thumbUrl = await put("original", file, extension(file));
    if (payload.kind === "official") originalUrl = url;
  }

  return {
    url,
    thumbUrl,
    originalUrl,
    width: variants?.display.width ?? null,
    height: variants?.display.height ?? null,
  };
}

/** Nahrá jednu fotku do galérie: súbory do Blobu, potom záznam do DB. */
export async function uploadPhoto(
  file: File,
  weddingId: number,
  payload: Exclude<UploadPayload, { kind: "page" }>,
): Promise<GalleryPhoto> {
  const { originalUrl, ...files } = await uploadFiles(file, weddingId, payload);
  return payload.kind === "official"
    ? registerPhoto({ kind: "official", albumId: payload.albumId, originalUrl, ...files })
    : registerPhoto({ kind: "guest", identity: payload.identity, ...files });
}

/** Nahrá viac fotiek, najviac `concurrency` naraz; hlási priebeh. */
export async function uploadMany<T>(
  files: File[],
  upload1: (file: File) => Promise<T>,
  onProgress: (done: number, failed: number) => void,
  onPhoto: (photo: T) => void,
  concurrency = 3,
): Promise<{ failed: number; lastError: string | null }> {
  let next = 0;
  let done = 0;
  let failed = 0;
  let lastError: string | null = null;
  const worker = async () => {
    while (next < files.length) {
      const file = files[next++];
      try {
        onPhoto(await upload1(file));
      } catch (err) {
        console.error(err);
        failed++;
        lastError = err instanceof Error ? err.message : "Nahrávanie zlyhalo.";
      }
      done++;
      onProgress(done, failed);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, files.length) }, worker));
  return { failed, lastError };
}

/** Strana vlastného piktogramu (prvok „Dary“) — stačí na 2× ostré zobrazenie. */
const ICON_SIDE = 256;

/**
 * Nahrá vlastný piktogram: v prehliadači ho vloží do štvorca 256×256 ako
 * PNG s priehľadnosťou (aj SVG — do úložiska ide iba obrázok, nie SVG kód).
 * Vracia URL v Blobe (priečinok stránky svadby).
 */
export async function uploadIcon(file: File, weddingId: number): Promise<string> {
  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = src;
    await img.decode().catch(() => {
      throw new Error("Tento obrázok sa nedá načítať — skús PNG, WebP alebo SVG.");
    });
    // SVG bez rozmerov má naturalWidth 0 — vykreslí sa do celého štvorca.
    const w = img.naturalWidth || ICON_SIDE;
    const h = img.naturalHeight || ICON_SIDE;
    const scale = Math.min(ICON_SIDE / w, ICON_SIDE / h);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = ICON_SIDE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas nie je dostupný.");
    ctx.drawImage(img, (ICON_SIDE - w * scale) / 2, (ICON_SIDE - h * scale) / 2, w * scale, h * scale);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Piktogram sa nepodarilo spracovať.");

    const payload: UploadPayload = { kind: "page" };
    const { url } = await upload(`${blobPrefix(weddingId, "page")}${crypto.randomUUID()}-icon.png`, blob, {
      access: "public",
      handleUploadUrl: "/api/fotky/upload",
      clientPayload: JSON.stringify(payload),
    });
    return url;
  } finally {
    URL.revokeObjectURL(src);
  }
}
