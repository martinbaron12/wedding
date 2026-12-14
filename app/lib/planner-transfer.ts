import { count, eq, sql } from "drizzle-orm";

import { cleanCategories, resolveCategories } from "@/app/lib/checklist";
import { db } from "@/db";
import { budgetItems, checklistTasks, planners, weddings } from "@/db/schema";

/**
 * Presun bezplatného plánovača (/planovac) do svadby: úlohy a položky
 * rozpočtu iba zmenia vlastníka (`planner_id` → `wedding_id`), takže ostanú
 * ich ID aj vzájomné prepojenia. Ak svadba už niečo má, plánovač sa pridá
 * na koniec; dátum a celkový rozpočet sa prevezmú, iba ak ich svadba nemá,
 * chýbajúce kategórie sa doplnia. Vráti počet presunutých úloh a položiek.
 */
export async function transferPlanner(plannerId: number, weddingId: number): Promise<{ tasks: number; items: number }> {
  const [[planner], [wedding], [{ n: wTasks }], [{ n: wItems }]] = await Promise.all([
    db.select().from(planners).where(eq(planners.id, plannerId)),
    db
      .select({ weddingDate: weddings.weddingDate, budgetTotal: weddings.budgetTotal, categories: weddings.categories })
      .from(weddings)
      .where(eq(weddings.id, weddingId)),
    db.select({ n: count() }).from(checklistTasks).where(eq(checklistTasks.weddingId, weddingId)),
    db.select({ n: count() }).from(budgetItems).where(eq(budgetItems.weddingId, weddingId)),
  ]);
  if (!planner) throw new Error("Plánovač sa nenašiel.");
  if (planner.movedToWeddingId) throw new Error("Plánovač už je presunutý do svadobnej stránky.");
  if (!wedding) throw new Error("Svadba sa nenašla.");

  // Kategórie: prázdna svadba prevezme kategórie plánovača, inak sa chýbajúce doplnia.
  let categories = wedding.categories;
  if (wTasks === 0 && wItems === 0) {
    categories = planner.categories ?? wedding.categories;
  } else if (planner.categories) {
    const own = resolveCategories(wedding.categories);
    const keys = new Set(own.map((c) => c.key));
    const extra = resolveCategories(planner.categories).filter((c) => !keys.has(c.key));
    if (extra.length) {
      try {
        categories = cleanCategories([...own, ...extra]);
      } catch {
        // Priveľa kategórií — úlohy z chýbajúcich sa zobrazia v „Ostatné“.
      }
    }
  }

  await db
    .update(weddings)
    .set({
      categories,
      weddingDate: wedding.weddingDate ?? planner.weddingDate,
      budgetTotal: wedding.budgetTotal ?? planner.budgetTotal,
    })
    .where(eq(weddings.id, weddingId));

  // Poradie za existujúcimi úlohami / položkami svadby.
  const tasks = await db
    .update(checklistTasks)
    .set({
      weddingId,
      plannerId: null,
      orderIndex: sql`${checklistTasks.orderIndex} + (SELECT COALESCE(MAX(t.order_index), -1) + 1 FROM ${checklistTasks} t WHERE t.wedding_id = ${weddingId})`,
    })
    .where(eq(checklistTasks.plannerId, plannerId))
    .returning({ id: checklistTasks.id });
  const items = await db
    .update(budgetItems)
    .set({
      weddingId,
      plannerId: null,
      orderIndex: sql`${budgetItems.orderIndex} + (SELECT COALESCE(MAX(b.order_index), -1) + 1 FROM ${budgetItems} b WHERE b.wedding_id = ${weddingId})`,
    })
    .where(eq(budgetItems.plannerId, plannerId))
    .returning({ id: budgetItems.id });

  await db.update(planners).set({ movedToWeddingId: weddingId }).where(eq(planners.id, plannerId));
  return { tasks: tasks.length, items: items.length };
}

/** Koľko toho plánovač má (na ponuku presunu v /moje-svadby). */
export async function plannerCounts(plannerId: number): Promise<{ tasks: number; items: number }> {
  const [[{ tasks }], [{ items }]] = await Promise.all([
    db.select({ tasks: count() }).from(checklistTasks).where(eq(checklistTasks.plannerId, plannerId)),
    db.select({ items: count() }).from(budgetItems).where(eq(budgetItems.plannerId, plannerId)),
  ]);
  return { tasks, items };
}
