import Link from "next/link";
import { desc, eq } from "drizzle-orm";

import LogoutButton from "@/app/components/LogoutButton";
import PageBackdrop from "@/app/components/PageBackdrop";
import SiteFooter from "@/app/components/SiteFooter";
import { openWeddingAction, startCheckoutAction } from "@/app/actions/account";
import { transferPlannerAction } from "@/app/actions/planner";
import { currentPlanner } from "@/app/lib/plan-scope";
import { plannerCounts } from "@/app/lib/planner-transfer";
import { isPlatformAdmin, requireAccountPage } from "@/app/lib/auth";
import { formatPrice, fulfillCheckoutById, isPaid, sellingEnabled } from "@/app/lib/billing";
import { requirePlatformHost, weddingBaseHost, weddingOrigin } from "@/app/lib/wedding";
import { db } from "@/db";
import { weddingMembers, weddings } from "@/db/schema";

import CreateWeddingForm from "./CreateWeddingForm";
import WaiverCheckbox from "./WaiverCheckbox";

export const metadata = {
  title: "Moje svadby",
};

export const dynamic = "force-dynamic";

const ROLE_LABEL = { owner: "vlastník", admin: "organizátor", dj: "DJ" } as const;

/** Účet na hlavnej doméne: zoznam svadieb používateľa a založenie novej. */
export default async function MyWeddingsPage({
  searchParams,
}: {
  searchParams: Promise<{ platba?: string }>;
}) {
  await requirePlatformHost();
  const user = await requireAccountPage("/moje-svadby");

  // Návrat zo Stripe Checkout — overíme platbu hneď (webhook môže prísť neskôr).
  const { platba } = await searchParams;
  const paidWeddingId = platba && sellingEnabled() ? await fulfillCheckoutById(platba) : null;

  const rows = await db
    .select({
      id: weddings.id,
      slug: weddings.slug,
      name: weddings.name,
      role: weddingMembers.role,
      paidAt: weddings.paidAt,
      hidden: weddings.hidden,
    })
    .from(weddingMembers)
    .innerJoin(weddings, eq(weddings.id, weddingMembers.weddingId))
    .where(eq(weddingMembers.userId, user.id))
    .orderBy(desc(weddings.createdAt));
  const list = await Promise.all(
    rows.map(async (w) => ({ ...w, origin: await weddingOrigin(w.slug), paid: isPaid(w) })),
  );
  const paidWedding = list.find((w) => w.id === paidWeddingId);
  // Doména, pod ktorou dostane svadba subdoménu (na náhľad adresy vo formulári).
  const baseHost = await weddingBaseHost();
  const price = formatPrice();
  // Bezplatný plánovač (/planovac) v tomto prehliadači — ponúkneme presun do svadby.
  const planner = await currentPlanner();
  const plannerData =
    planner && !planner.planner.movedToWeddingId ? await plannerCounts(planner.planner.id) : null;
  const plan = plannerData && plannerData.tasks + plannerData.items > 0 ? plannerData : null;

  return (
    <main className="relative isolate min-h-screen py-16 px-6">
      <PageBackdrop />
      <div className="max-w-2xl mx-auto space-y-6">
        <header className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="font-serif text-4xl md:text-5xl text-brand-900">Moje svadby</h1>
            <p className="text-sm text-slate-500 mt-1">{user.email}</p>
          </div>
          <div className="flex items-center gap-2">
            {isPlatformAdmin(user) && (
              <Link
                href="/odpocet/admin"
                className="inline-flex items-center min-h-10 px-4 rounded-full border border-slate-200 bg-white text-sm text-slate-700 hover:bg-slate-50"
              >
                Admin odpočtu
              </Link>
            )}
            <LogoutButton />
          </div>
        </header>

        {paidWedding && (
          <div
            role="status"
            className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-2xl px-5 py-4"
          >
            Ďakujeme za platbu! Stránka <strong>{paidWedding.name}</strong> je zverejnená a hostia
            ju uvidia na{" "}
            <a href={paidWedding.origin} className="underline">
              {paidWedding.origin.replace(/^https?:\/\//, "")}
            </a>
            .
          </div>
        )}

        {plan && (
          <div className="rounded-2xl border border-brand-200 bg-gradient-to-r from-brand-50 to-white px-5 py-4 text-sm text-slate-700">
            <p className="font-medium text-brand-900">
              📋 V tomto prehliadači máš plánovač: {plan.tasks} {plan.tasks === 1 ? "úloha" : plan.tasks >= 2 && plan.tasks <= 4 ? "úlohy" : "úloh"} a{" "}
              {plan.items} {plan.items === 1 ? "položka" : plan.items >= 2 && plan.items <= 4 ? "položky" : "položiek"} rozpočtu.
            </p>
            <p className="mt-1 text-slate-600">
              {list.some((w) => w.role !== "dj")
                ? "Presuň ho do svadby tlačidlom „Preniesť plánovač“ alebo ho prenes pri zakladaní novej svadby nižšie."
                : "Pri zakladaní svadby nižšie sa checklist aj rozpočet presunú do nej."}
            </p>
          </div>
        )}

        {list.length > 0 && (
          <ul className="space-y-3">
            {list.map((w) => (
              <li
                key={w.id}
                className="bg-white rounded-2xl border border-brand-100 shadow-sm p-5 flex items-center justify-between gap-4 flex-wrap"
              >
                <div className="min-w-0">
                  <p className="font-serif text-2xl text-brand-900 truncate">{w.name}</p>
                  <a
                    href={w.origin}
                    className="text-sm text-slate-500 hover:text-brand-700 break-all"
                  >
                    {w.origin.replace(/^https?:\/\//, "")}
                  </a>
                  <span className="ml-2 text-[11px] uppercase tracking-wider text-slate-400">
                    {ROLE_LABEL[w.role]}
                  </span>
                  {!w.paid ? (
                    <span className="ml-2 text-[11px] uppercase tracking-wider text-amber-700">
                      nezverejnená
                    </span>
                  ) : (
                    w.hidden && (
                      <span className="ml-2 text-[11px] uppercase tracking-wider text-slate-500">
                        skrytá
                      </span>
                    )
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {!w.paid && w.role !== "dj" && (
                    <form
                      id={`zaplatit-${w.id}`}
                      action={startCheckoutAction.bind(null, w.id)}
                    >
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-full bg-amber-500 text-white text-sm font-medium shadow-sm hover:bg-amber-600 transition-colors"
                      >
                        Zverejniť za {price}
                      </button>
                    </form>
                  )}
                  {plan && w.role !== "dj" && (
                    <form action={transferPlannerAction.bind(null, w.id)}>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-full border border-brand-200 bg-white text-brand-800 text-sm font-medium hover:bg-brand-50 transition-colors"
                      >
                        📋 Preniesť plánovač
                      </button>
                    </form>
                  )}
                  <form action={openWeddingAction.bind(null, w.id)}>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-full bg-brand-600 text-white text-sm font-medium shadow-sm hover:bg-brand-700 transition-colors"
                    >
                      {w.role === "dj" ? "Otvoriť playlist" : "Administrácia"} →
                    </button>
                  </form>
                </div>
                {!w.paid && w.role !== "dj" && <WaiverCheckbox formId={`zaplatit-${w.id}`} />}
              </li>
            ))}
          </ul>
        )}

        <section className="bg-white rounded-3xl shadow-xl border border-brand-100 overflow-hidden">
          <div className="px-6 pt-6 pb-4 border-b border-slate-100">
            <h2 className="font-serif text-2xl text-brand-900">
              {list.length ? "Nová svadba" : "Vytvor svoju prvú svadbu"}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Svadba dostane vlastnú adresu, ktorú pošleš hosťom.
              {sellingEnabled() &&
                ` Pripravíš ju zadarmo, hostia ju uvidia po jednorazovej platbe ${price}.`}
            </p>
          </div>
          <CreateWeddingForm baseHost={baseHost} planner={plan} />
        </section>
      </div>
      <SiteFooter />
    </main>
  );
}
