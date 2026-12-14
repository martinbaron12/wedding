import { redirect } from "next/navigation";

import { getBudget } from "@/app/actions/budget";
import { getChecklist } from "@/app/actions/checklist";
import { PlanPathsProvider } from "@/app/checklist/plan-paths";
import { PLANNER_PATHS } from "@/app/lib/plan-scope";
import BudgetClient from "@/app/rozpocet/BudgetClient";

import PlannerShell from "../PlannerShell";
import { plannerPage } from "../data";

export const metadata = {
  title: "Svadobný rozpočet zadarmo",
  robots: { index: false },
};

export const dynamic = "force-dynamic";

export default async function PlannerBudgetPage() {
  const { current, loggedIn, categories, today } = await plannerPage();
  if (!current || current.planner.movedToWeddingId) redirect("/planovac");
  const [items, tasks] = await Promise.all([getBudget(), getChecklist()]);

  return (
    <PlannerShell active="budget" token={current.token} loggedIn={loggedIn}>
      <PlanPathsProvider value={PLANNER_PATHS}>
        <BudgetClient
          initialItems={items}
          initialTotal={current.planner.budgetTotal}
          tasks={tasks.map((t) => ({ id: t.id, title: t.title, done: t.done, phase: t.phase, dueDate: t.dueDate, category: t.category }))}
          initialCategories={categories}
          today={today}
        />
      </PlanPathsProvider>
    </PlannerShell>
  );
}
