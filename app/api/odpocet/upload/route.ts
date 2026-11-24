import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";

import { clientIp } from "@/app/odpocet/lib/server";
import { isRateLimited, recordFailure } from "@/app/lib/rate-limit";
import { isPlatformHost } from "@/app/lib/wedding";

const HOUR = 60 * 60 * 1000;
const MAX_UPLOADS_PER_HOUR = 30;

/**
 * Token na nahratie fotky do bezplatného odpočtu (bez účtu). Prehliadač
 * fotku pred nahratím zmenší na JPEG, tu len obmedzíme typ, veľkosť,
 * cestu (`odpocet/`) a počet nahratí z jednej IP.
 */
export async function POST(request: Request): Promise<Response> {
  if (!(await isPlatformHost())) return Response.json({ error: "Not found" }, { status: 404 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return Response.json({ error: "Storage not configured" }, { status: 503 });
  }
  const body = (await request.json()) as HandleUploadBody;

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith("odpocet/") || pathname.includes("..")) throw new Error("Invalid path");
        const key = `countdown-upload:${await clientIp()}`;
        if (await isRateLimited(key, MAX_UPLOADS_PER_HOUR)) throw new Error("Too many uploads");
        await recordFailure(key, HOUR);
        return {
          allowedContentTypes: ["image/jpeg", "image/png", "image/webp"],
          maximumSizeInBytes: 6 * 1024 * 1024,
          addRandomSuffix: true,
          cacheControlMaxAge: 365 * 24 * 60 * 60,
        };
      },
    });
    return Response.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    return Response.json({ error: message }, { status: 400 });
  }
}
