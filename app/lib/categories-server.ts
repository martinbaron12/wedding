import { resolveCategories, type CategoryKey, type ChecklistCategory } from "@/app/lib/checklist";
import { loadPlanSettings, type PlanScope } from "@/app/lib/plan-scope";

/** Kategórie svadby / plánovača (vlastné alebo predvolené). */
export async function loadCategories(scope: PlanScope): Promise<ChecklistCategory[]> {
  return resolveCategories((await loadPlanSettings(scope)).categories);
}

export async function assertCategory(scope: PlanScope, key: unknown): Promise<CategoryKey> {
  if (typeof key !== "string" || !(await loadCategories(scope)).some((c) => c.key === key)) throw new Error("Neznáma kategória.");
  return key;
}
