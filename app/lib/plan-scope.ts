import { createHash, randomBytes } from "node:crypto";

import { eq, type SQL } from "drizzle-orm";
import { cookies } from "next/headers";
import { cache } from "react";

import { requireAdmin } from "@/app/lib/auth";
import { isPlatformHost } from "@/app/lib/wedding";
import { db } from "@/db";
import { budgetItems, checklistTasks, planners, weddings, type ChecklistCategoryDef, type Planner } from "@/db/schema";

/**
 * Komu patria úlohy checklistu a položky rozpočtu:
 *  - na doméne svadby admin svadby (`wedding_id`),
 *  - na hlavnej doméne bezplatný plánovač z cookie (`planner_id`, /planovac).
 *
 * Akcie checklistu a rozpočtu (app/actions/checklist.ts, budget.ts,
 * categories.ts) volajú iba `requirePlanScope()` — rovnaké klientske
 * komponenty tak fungujú v administrácii svadby aj v plánovači.
 */
export type PlanScope = { kind: "wedding" | "planner"; id: number };

export const PLANNER_COOKIE = "nasden_planner";
/** Cookie vydrží najdlhšie, čo prehliadače dovolia (~400 dní); obnoví sa pri každej návšteve. */
const COOKIE_MAX_AGE = 400 * 24 * 60 * 60;

export function hashPlannerToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newPlannerToken(): { token: string; hash: string } {
  const token = randomBytes(18).toString("base64url");
  return { token, hash: hashPlannerToken(token) };
}

export async function setPlannerCookie(token: string): Promise<void> {
  (await cookies()).set(PLANNER_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });
}

export async function plannerByToken(token: string | null | undefined): Promise<Planner | null> {
  if (!token || token.length > 64) return null;
  const [row] = await db.select().from(planners).where(eq(planners.tokenHash, hashPlannerToken(token)));
  return row ?? null;
}

/** Plánovač z cookie tohto prehliadača (raz za request). */
export const currentPlanner = cache(async (): Promise<{ planner: Planner; token: string } | null> => {
  const token = (await cookies()).get(PLANNER_COOKIE)?.value;
  const planner = await plannerByToken(token);
  return planner && token ? { planner, token } : null;
});

export async function requirePlanScope(): Promise<PlanScope> {
  if (await isPlatformHost()) {
    const current = await currentPlanner();
    if (!current) throw new Error("Plánovač sa nenašiel. Otvor ho znova cez svoj súkromný odkaz.");
    if (current.planner.movedToWeddingId) throw new Error("Plánovač už je presunutý do svadobnej stránky.");
    return { kind: "planner", id: current.planner.id };
  }
  return { kind: "wedding", id: await requireAdmin() };
}

export function ownsTask(s: PlanScope): SQL {
  return s.kind === "wedding" ? eq(checklistTasks.weddingId, s.id) : eq(checklistTasks.plannerId, s.id);
}

export function ownsItem(s: PlanScope): SQL {
  return s.kind === "wedding" ? eq(budgetItems.weddingId, s.id) : eq(budgetItems.plannerId, s.id);
}

/** Stĺpec vlastníka pre INSERT. */
export function ownerValues(s: PlanScope): { weddingId: number } | { plannerId: number } {
  return s.kind === "wedding" ? { weddingId: s.id } : { plannerId: s.id };
}

export type PlanSettings = {
  weddingDate: string | null;
  budgetTotal: number | null;
  categories: ChecklistCategoryDef[] | null;
};

export async function loadPlanSettings(s: PlanScope): Promise<PlanSettings> {
  const table = s.kind === "wedding" ? weddings : planners;
  const [row] = await db
    .select({ weddingDate: table.weddingDate, budgetTotal: table.budgetTotal, categories: table.categories })
    .from(table)
    .where(eq(table.id, s.id));
  return row ?? { weddingDate: null, budgetTotal: null, categories: null };
}

export async function savePlanSettings(s: PlanScope, set: Partial<PlanSettings>): Promise<void> {
  if (s.kind === "wedding") await db.update(weddings).set(set).where(eq(weddings.id, s.id));
  else await db.update(planners).set(set).where(eq(planners.id, s.id));
}

/** Cesty k checklistu a rozpočtu — v administrácii svadby a v plánovači. */
export function planPaths(s: PlanScope): { checklist: string; budget: string } {
  return s.kind === "wedding" ? { checklist: "/checklist", budget: "/rozpocet" } : PLANNER_PATHS;
}

export const PLANNER_PATHS = { checklist: "/planovac", budget: "/planovac/rozpocet" };
