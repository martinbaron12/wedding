import { upload } from "@vercel/blob/client";

const MAX_SIDE = 1600;

/**
 * Zmenší fotku v prehliadači na JPEG (max 1600 px, s otočením podľa EXIF)
 * a nahrá ju priamo do Vercel Blob (token vydá /api/odpocet/upload).
 */
export async function uploadCountdownImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  let blob: Blob | null;
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
  } finally {
    bitmap.close();
  }
  if (!blob) throw new Error("encode");
  const result = await upload(`odpocet/${crypto.randomUUID()}.jpg`, blob, {
    access: "public",
    handleUploadUrl: "/api/odpocet/upload",
    contentType: "image/jpeg",
  });
  return result.url;
}

/** Fotka do vlastného Save the Date (editor z blokov / voľný plagát) — s rozmermi. */
export async function uploadCountdownPhoto(file: File): Promise<{ url: string; thumbUrl: string; width: number; height: number }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  bitmap.close();
  const url = await uploadCountdownImage(file);
  return { url, thumbUrl: url, width, height };
}
