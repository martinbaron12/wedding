import { eq, lt, and } from "drizzle-orm";
import { after } from "next/server";

import { getCurrentUser } from "@/app/lib/auth";
import { resolveCategories } from "@/app/lib/checklist";
import { currentPlanner } from "@/app/lib/plan-scope";
import { requirePlatformHost } from "@/app/lib/wedding";
import { db } from "@/db";
import { planners } from "@/db/schema";

/** Spoločné pre stránky plánovača: plánovač z cookie a či je návštevník prihlásený. */
export async function plannerPage() {
  await requirePlatformHost();
  const [current, user] = await Promise.all([currentPlanner(), getCurrentUser()]);
  if (current && !current.planner.movedToWeddingId) {
    // Posledná návšteva (na neskoršie upratanie opustených plánovačov) — najviac raz za deň.
    const id = current.planner.id;
    after(() =>
      db
        .update(planners)
        .set({ lastSeenAt: new Date() })
        .where(and(eq(planners.id, id), lt(planners.lastSeenAt, new Date(Date.now() - 24 * 60 * 60 * 1000)))),
    );
  }
  return {
    current,
    loggedIn: Boolean(user),
    categories: resolveCategories(current?.planner.categories),
    today: new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bratislava" }).format(new Date()),
  };
}
