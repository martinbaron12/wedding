import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { and, eq } from "drizzle-orm";

import { canViewWedding, getCurrentRole } from "@/app/lib/auth";
import { ALLOWED_IMAGE_TYPES, blobPrefix, type UploadPayload } from "@/app/lib/photos";
import { blobConfigured, resolveGuestUploader } from "@/app/lib/photos-server";
import { getWedding } from "@/app/lib/wedding";
import { db } from "@/db";
import { photoAlbums } from "@/db/schema";

const MB = 1024 * 1024;

/**
 * Prehliadač nahráva fotky priamo do Vercel Blob (obíde limit veľkosti
 * requestu serverových funkcií). Sem si pýta jednorazový token na jeden
 * súbor — tu overíme, kto nahráva a kam smie súbor uložiť. Záznam do DB
 * potom vytvorí server action `registerPhoto` (app/actions/photos.ts).
 */
export async function POST(request: Request): Promise<Response> {
  if (!blobConfigured()) {
    return Response.json({ error: "Úložisko fotiek nie je nastavené." }, { status: 503 });
  }
  const body = (await request.json()) as HandleUploadBody;

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const wedding = await getWedding();
        if (!wedding) throw new Error("Neznáma svadba.");

        let payload: UploadPayload;
        try {
          payload = JSON.parse(clientPayload ?? "");
        } catch {
          throw new Error("Neplatná požiadavka.");
        }

        if (payload.kind === "official") {
          if ((await getCurrentRole()) !== "admin") throw new Error("Nahrávať oficiálne fotky môže iba admin.");
          const [album] = await db
            .select({ id: photoAlbums.id })
            .from(photoAlbums)
            .where(and(eq(photoAlbums.weddingId, wedding.id), eq(photoAlbums.id, Number(payload.albumId))));
          if (!album) throw new Error("Album neexistuje.");
        } else if (payload.kind === "guest") {
          if (!(await canViewWedding(wedding))) throw new Error("Táto stránka ešte nie je zverejnená.");
          await resolveGuestUploader(wedding.id, payload.identity);
        } else if (payload.kind === "page") {
          if ((await getCurrentRole()) !== "admin") throw new Error("Fotky na stránku môže nahrávať iba admin.");
        } else {
          throw new Error("Neplatná požiadavka.");
        }

        if (!pathname.startsWith(blobPrefix(wedding.id, payload.kind)) || pathname.includes("..")) {
          throw new Error("Neplatná cesta súboru.");
        }

        return {
          allowedContentTypes: ALLOWED_IMAGE_TYPES,
          // Originály oficiálnych fotiek bývajú veľké, hostia posielajú zmenšené.
          maximumSizeInBytes: payload.kind === "official" ? 60 * MB : 25 * MB,
          addRandomSuffix: true,
          cacheControlMaxAge: 365 * 24 * 60 * 60,
        };
      },
    });
    return Response.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Nahrávanie zlyhalo.";
    return Response.json({ error: message }, { status: 400 });
  }
}
