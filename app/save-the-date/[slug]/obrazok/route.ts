import { currentOrigin, isPlatformHost } from "@/app/lib/wedding";

import { renderCountdownImage, type ImageFormat } from "@/app/odpocet/lib/og";
import { countdownData, getCountdown } from "@/app/odpocet/lib/server";

/**
 * Obrázok odpočtu na stiahnutie / zdieľanie:
 * `?f=story` (1080×1920, Instagram story), `?f=square` (1080×1080), `?f=og`.
 */
export async function GET(request: Request, ctx: RouteContext<"/save-the-date/[slug]/obrazok">) {
  if (!(await isPlatformHost())) return new Response("Not found", { status: 404 });
  const { slug } = await ctx.params;
  const row = await getCountdown(slug);
  if (!row) return new Response("Not found", { status: 404 });

  const f = new URL(request.url).searchParams.get("f");
  const format: ImageFormat = f === "square" || f === "og" ? f : "story";
  const host = (await currentOrigin()).replace(/^https?:\/\//, "");
  const img = await renderCountdownImage(countdownData(row), format, `${host}/save-the-date/${slug}`);
  const headers = new Headers(img.headers);
  // S verziou (`v`) sa adresa po každej úprave zmení, takže sa smie cachovať dlhšie
  // (počet dní v náhľade sa aj tak mení raz za deň).
  headers.set("Cache-Control", new URL(request.url).searchParams.has("v") ? "public, max-age=3600, s-maxage=3600" : "public, max-age=600");
  headers.set("Content-Disposition", `inline; filename="${slug}-${format}.png"`);
  return new Response(img.body, { status: 200, headers });
}
