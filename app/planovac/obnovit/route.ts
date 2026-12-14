import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { plannerByToken, setPlannerCookie } from "@/app/lib/plan-scope";
import { requirePlatformHost } from "@/app/lib/wedding";

/**
 * Súkromný odkaz na plánovač (`/planovac/obnovit?k=…`) — otvorí ho
 * v ďalšom prehliadači / zariadení (uloží kľúč do cookie).
 */
export async function GET(req: NextRequest) {
  await requirePlatformHost();
  const token = req.nextUrl.searchParams.get("k");
  const planner = await plannerByToken(token);
  if (!planner || !token) redirect("/planovac?chyba=odkaz");
  await setPlannerCookie(token);
  redirect("/planovac");
}
