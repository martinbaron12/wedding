"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { ownsItem, ownsTask, requirePlanScope, savePlanSettings } from "@/app/lib/plan-scope";
import { loadCategories } from "@/app/lib/categories-server";
import { categoryOf, cleanCategories, resolveCategories, type CategoryDef, type ChecklistCategory } from "@/app/lib/checklist";
import { db } from "@/db";
import { budgetItems, checklistTasks } from "@/db/schema";

/**
 * Uloží kategórie svadby (spoločné pre checklist aj rozpočet). Úlohy a
 * položky zo zmazaných kategórií sa presunú podľa `moves` (kľúč zmazanej →
 * kľúč cieľovej), inak do „Ostatné“ / poslednej kategórie.
 */
export async function saveCategories(input: CategoryDef[], moves: Record<string, string> = {}): Promise<ChecklistCategory[]> {
  const scope = await requirePlanScope();
  const next = cleanCategories(input);
  const old = await loadCategories(scope);
  const keys = new Set(next.map((c) => c.key));

  const removed = old.filter((c) => !keys.has(c.key)).map((c) => c.key);
  // Úlohy / položky s neznámou kategóriou (zobrazené ako „Ostatné“) tiež upraceme.
  const targets = new Map<string, string>();
  for (const key of removed) {
    const to = moves[key];
    targets.set(key, typeof to === "string" && keys.has(to) ? to : categoryOf(next, key).key);
  }

  await savePlanSettings(scope, { categories: next });
  await Promise.all(
    [...targets].flatMap(([from, to]) => [
      db
        .update(checklistTasks)
        .set({ category: to })
        .where(and(ownsTask(scope), eq(checklistTasks.category, from))),
      db
        .update(budgetItems)
        .set({ category: to })
        .where(and(ownsItem(scope), inArray(budgetItems.category, [from]))),
    ]),
  );
  revalidatePath("/checklist");
  revalidatePath("/rozpocet");
  revalidatePath("/planovac", "layout");
  return resolveCategories(next);
}
