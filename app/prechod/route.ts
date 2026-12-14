import { and, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { consumeLoginToken, startSession } from "@/app/lib/auth";
import { getWedding } from "@/app/lib/wedding";
import { db } from "@/db";
import { weddingMembers } from "@/db/schema";

/**
 * Prechod z hlavnej domény (/moje-svadby) do administrácie svadby.
 * Subdoména má vlastné cookies, preto hlavná doména vystaví jednorazový
 * token (app/actions/account.ts) a tu ho vymeníme za session svadby.
 * Neplatný / použitý / expirovaný token → bežné prihlásenie.
 */
export async function GET(req: NextRequest) {
  const wedding = await getWedding();
  if (!wedding) notFound();

  const token = req.nextUrl.searchParams.get("t");
  const userId = token ? await consumeLoginToken(wedding.id, token) : null;
  if (!userId) redirect("/login");

  const [member] = await db
    .select({ role: weddingMembers.role })
    .from(weddingMembers)
    .where(and(eq(weddingMembers.weddingId, wedding.id), eq(weddingMembers.userId, userId)));
  if (!member) redirect("/login");

  await startSession(wedding.id, userId);
  if (member.role === "dj") redirect("/music");
  // Po presune plánovača (app/actions/planner.ts) rovno do checklistu.
  redirect(req.nextUrl.searchParams.get("n") === "checklist" ? "/checklist" : "/guests");
}
