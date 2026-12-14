"use server";

import { and, eq, inArray } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { createLoginToken, requireAccount } from "@/app/lib/auth";
import { PLANNER_COOKIE, currentPlanner, newPlannerToken, setPlannerCookie } from "@/app/lib/plan-scope";
import { transferPlanner } from "@/app/lib/planner-transfer";
import { isRateLimited, recordFailure } from "@/app/lib/rate-limit";
import { requirePlatformHost, weddingOrigin } from "@/app/lib/wedding";
import { db } from "@/db";
import { planners, weddingMembers, weddings } from "@/db/schema";

/** Bezplatný plánovač (/planovac) — založenie bez účtu a presun do svadby. */

const MAX_CREATES_PER_HOUR = 10;
const HOUR = 60 * 60 * 1000;

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}

/** Založí prázdny plánovač pre tento prehliadač (cookie) a otvorí ho. */
export async function startPlannerAction(): Promise<void> {
  await requirePlatformHost();
  const current = await currentPlanner();
  if (current && !current.planner.movedToWeddingId) redirect("/planovac");

  const rateKey = `planner-create:${await clientIp()}`;
  if (await isRateLimited(rateKey, MAX_CREATES_PER_HOUR)) {
    throw new Error("Príliš veľa nových plánovačov z tejto siete. Skús to o hodinu.");
  }
  const { token, hash } = newPlannerToken();
  await db.insert(planners).values({ tokenHash: hash });
  await recordFailure(rateKey, HOUR);
  await setPlannerCookie(token);
  redirect("/planovac");
}

/** Odpojí plánovač z tohto prehliadača (dáta ostanú, dá sa vrátiť cez súkromný odkaz). */
export async function forgetPlannerAction(): Promise<void> {
  await requirePlatformHost();
  (await cookies()).delete(PLANNER_COOKIE);
  redirect("/planovac");
}

/**
 * Presunie plánovač z tohto prehliadača do svadby, ktorú používateľ
 * spravuje, a pošle ho do jej checklistu.
 */
export async function transferPlannerAction(weddingId: number): Promise<void> {
  await requirePlatformHost();
  const user = await requireAccount();
  const current = await currentPlanner();
  if (!current || current.planner.movedToWeddingId) throw new Error("V tomto prehliadači nie je žiadny plánovač na presun.");

  const [row] = await db
    .select({ slug: weddings.slug })
    .from(weddingMembers)
    .innerJoin(weddings, eq(weddings.id, weddingMembers.weddingId))
    .where(and(eq(weddingMembers.weddingId, weddingId), eq(weddingMembers.userId, user.id), inArray(weddingMembers.role, ["owner", "admin"])));
  if (!row) throw new Error("K tejto svadbe nemáš prístup.");

  await transferPlanner(current.planner.id, weddingId);
  const token = await createLoginToken(weddingId, user.id);
  redirect(`${await weddingOrigin(row.slug)}/prechod?t=${encodeURIComponent(token)}&n=checklist`);
}
