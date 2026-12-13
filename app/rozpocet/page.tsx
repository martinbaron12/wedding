import { getBudget } from "@/app/actions/budget";
import { getChecklist } from "@/app/actions/checklist";
import AdminNav from "@/app/components/AdminNav";
import PageBackdrop from "@/app/components/PageBackdrop";
import { requireAdminPage } from "@/app/lib/auth";
import { resolvePhases } from "@/app/lib/checklist";
import { requireWedding } from "@/app/lib/wedding";

import BudgetClient from "./BudgetClient";

export const metadata = {
  title: "Rozpočet · admin",
};

export const dynamic = "force-dynamic";

export default async function BudgetPage() {
  await requireAdminPage();
  const [wedding, items, tasks] = await Promise.all([requireWedding(), getBudget(), getChecklist()]);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bratislava" }).format(new Date());

  return (
    <>
      <AdminNav />
      <main className="relative isolate min-h-screen pt-8 pb-24 px-4 sm:px-6">
        <PageBackdrop />
        <div className="max-w-6xl mx-auto">
          <BudgetClient
            initialItems={items}
            initialTotal={wedding.budgetTotal}
            tasks={tasks.map((t) => ({ id: t.id, title: t.title, done: t.done, phase: t.phase, dueDate: t.dueDate }))}
            weddingDate={wedding.weddingDate}
            phases={resolvePhases(wedding.checklistPhases)}
            today={today}
          />
        </div>
      </main>
    </>
  );
}
