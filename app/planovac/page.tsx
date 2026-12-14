import Link from "next/link";

import { getBudget } from "@/app/actions/budget";
import { getChecklist } from "@/app/actions/checklist";
import { startPlannerAction } from "@/app/actions/planner";
import ChecklistClient from "@/app/checklist/ChecklistClient";
import { PlanPathsProvider } from "@/app/checklist/plan-paths";
import { PLANNER_PATHS } from "@/app/lib/plan-scope";

import PlannerShell from "./PlannerShell";
import { plannerPage } from "./data";

export const metadata = {
  title: "Svadobný checklist a rozpočet zadarmo",
  description:
    "Bezplatný svadobný plánovač bez registrácie: checklist úloh s odporúčaným plánom a rozpočet prepojený s úlohami. Keď si založíte svadobnú stránku, všetko sa presunie.",
};

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ uloha?: string; chyba?: string }> };

export default async function PlannerPage({ searchParams }: Props) {
  const { current, loggedIn, categories, today } = await plannerPage();
  const { uloha, chyba } = await searchParams;

  if (!current || current.planner.movedToWeddingId) {
    return (
      <PlannerShell loggedIn={loggedIn}>
        <Intro moved={Boolean(current?.planner.movedToWeddingId)} badLink={chyba === "odkaz"} loggedIn={loggedIn} />
      </PlannerShell>
    );
  }

  const [tasks, budget] = await Promise.all([getChecklist(), getBudget()]);
  return (
    <PlannerShell active="checklist" token={current.token} loggedIn={loggedIn}>
      <PlanPathsProvider value={PLANNER_PATHS}>
        <ChecklistClient
          initialTasks={tasks}
          initialBudget={budget}
          initialWeddingDate={current.planner.weddingDate}
          initialCategories={categories}
          suggestedDate={null}
          today={today}
          initialOpenId={Number(uloha) || null}
          budgetTotal={current.planner.budgetTotal}
        />
      </PlanPathsProvider>
    </PlannerShell>
  );
}

const FEATURES = [
  { icon: "✅", title: "Checklist úloh", text: "Odporúčaný plán od zásnub po svadobný deň, termíny podľa dátumu svadby, podúlohy a stavy." },
  { icon: "💶", title: "Rozpočet", text: "Plánované a skutočné sumy, zálohy, doplatky a splatnosti. Výdavky prepojíte s úlohami." },
  { icon: "🔗", title: "Bez registrácie", text: "Plánovač je v tomto prehliadači a cez súkromný odkaz ho otvoríte aj na inom zariadení." },
  { icon: "💍", title: "Keď budete chcieť viac", text: "Založte si svadobnú stránku a checklist aj rozpočet sa do nej presunú — nič neprepisujete." },
];

function Intro({ moved, badLink, loggedIn }: { moved: boolean; badLink: boolean; loggedIn: boolean }) {
  return (
    <div className="max-w-4xl mx-auto">
      {badLink && (
        <p role="alert" className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-800">
          Tento odkaz na plánovač neplatí. Skontroluj, či si ho skopíroval(a) celý.
        </p>
      )}
      {moved && (
        <div className="mb-8 rounded-3xl border border-emerald-200 bg-emerald-50/90 px-6 py-5 text-emerald-900">
          <p className="font-serif text-2xl">Plánovač je presunutý do vašej svadobnej stránky 🎉</p>
          <p className="mt-1 text-sm">Checklist aj rozpočet teraz nájdete v administrácii svadby.</p>
          <Link
            href={loggedIn ? "/moje-svadby" : "/login?next=%2Fmoje-svadby"}
            className="mt-4 inline-flex items-center gap-2 min-h-10 px-5 rounded-full bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
          >
            Moje svadby <span aria-hidden="true">→</span>
          </Link>
        </div>
      )}

      <section className="text-center pt-6 pb-12">
        <p className="text-xs uppercase tracking-[0.3em] text-rose-600 font-medium">Zadarmo · bez registrácie</p>
        <h1 className="font-serif text-5xl md:text-6xl text-brand-900 mt-4 leading-tight">Svadobný checklist a rozpočet</h1>
        <p className="mt-6 text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto">
          Majte všetky úlohy aj výdavky na svadbu na jednom mieste. Začnite hneď — bez účtu a bez svadobnej stránky.
        </p>
        <form action={startPlannerAction} className="mt-10">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-brand-600 text-white font-medium shadow-lg shadow-brand-500/20 hover:bg-brand-700 active:scale-95 transition-all"
          >
            {moved ? "Začať nový plánovač" : "Začať plánovať zadarmo"} <span aria-hidden="true">→</span>
          </button>
        </form>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        {FEATURES.map((f) => (
          <div key={f.title} className="bg-white/80 backdrop-blur rounded-2xl border border-brand-100 shadow-sm p-5">
            <p className="text-2xl" aria-hidden="true">
              {f.icon}
            </p>
            <h2 className="font-serif text-xl text-brand-900 mt-2">{f.title}</h2>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">{f.text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
