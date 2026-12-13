import { getBudget } from "@/app/actions/budget";
import { getChecklist } from "@/app/actions/checklist";
import AdminNav from "@/app/components/AdminNav";
import PageBackdrop from "@/app/components/PageBackdrop";
import { requireAdminPage } from "@/app/lib/auth";
import { isIsoDate, resolveCategories } from "@/app/lib/checklist";
import { getPage } from "@/app/lib/page-server";
import { requireWedding } from "@/app/lib/wedding";

import ChecklistClient from "./ChecklistClient";

export const metadata = {
  title: "Checklist · admin",
};

export const dynamic = "force-dynamic";

/** Dátum z odpočtu na hlavnej stránke — ponúkne sa, kým pár dátum nezadá. */
async function dateFromMainPage(weddingId: number): Promise<string | null> {
  const page = await getPage(weddingId);
  for (const block of page.blocks) {
    for (const el of block.elements) {
      if (el.type === "countdown") {
        const date = el.target.slice(0, 10);
        if (isIsoDate(date)) return date;
      }
    }
  }
  return null;
}

type Props = { searchParams: Promise<{ uloha?: string }> };

export default async function ChecklistPage({ searchParams }: Props) {
  const weddingId = await requireAdminPage();
  const [wedding, tasks, budget] = await Promise.all([requireWedding(), getChecklist(), getBudget()]);
  const { uloha } = await searchParams;
  const suggestedDate = wedding.weddingDate ? null : await dateFromMainPage(weddingId);
  // Dnešok v slovenskom čase — rovnaký na serveri aj v prehliadači.
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bratislava" }).format(new Date());

  return (
    <>
      <AdminNav />
      <main className="relative isolate min-h-screen pt-8 pb-24 px-4 sm:px-6">
        <PageBackdrop />
        <div className="max-w-6xl mx-auto">
          <ChecklistClient
            initialTasks={tasks}
            initialBudget={budget}
            initialWeddingDate={wedding.weddingDate}
            initialCategories={resolveCategories(wedding.categories)}
            suggestedDate={suggestedDate}
            today={today}
            initialOpenId={Number(uloha) || null}
            budgetTotal={wedding.budgetTotal}
          />
        </div>
      </main>
    </>
  );
}
