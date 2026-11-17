import { desc, eq } from "drizzle-orm";
import Link from "next/link";

import LogoutButton from "@/app/components/LogoutButton";
import PageBackdrop from "@/app/components/PageBackdrop";
import SiteFooter from "@/app/components/SiteFooter";
import { openWeddingAction, startCheckoutAction } from "@/app/actions/account";
import { requireAccountPage } from "@/app/lib/auth";
import { formatPrice, fulfillCheckoutById, isPaid, sellingEnabled } from "@/app/lib/billing";
import { requirePlatformHost, weddingBaseHost, weddingOrigin } from "@/app/lib/wedding";
import { db } from "@/db";
import { weddingMembers, weddings } from "@/db/schema";

import CreateWeddingForm from "./CreateWeddingForm";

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

  return (
    <main className="relative isolate min-h-screen py-16 px-6">
      <PageBackdrop />
      <div className="max-w-2xl mx-auto space-y-6">
        <header className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="font-serif text-4xl md:text-5xl text-brand-900">Moje svadby</h1>
            <p className="text-sm text-slate-500 mt-1">{user.email}</p>
          </div>
          <LogoutButton />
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
                  <form action={openWeddingAction.bind(null, w.id)}>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-full bg-brand-600 text-white text-sm font-medium shadow-sm hover:bg-brand-700 transition-colors"
                    >
                      {w.role === "dj" ? "Otvoriť playlist" : "Administrácia"} →
                    </button>
                  </form>
                </div>
                {!w.paid && w.role !== "dj" && (
                  <label className="basis-full flex items-start gap-2.5 text-xs text-slate-500 leading-relaxed">
                    <input
                      type="checkbox"
                      name="waiver"
                      form={`zaplatit-${w.id}`}
                      required
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-brand-200 accent-amber-500"
                    />
                    <span>
                      Súhlasím so zverejnením stránky ihneď po zaplatení a beriem na vedomie, že
                      tým strácam právo odstúpiť od zmluvy do 14 dní (
                      <Link href="/obchodne-podmienky" target="_blank" className="underline">
                        obchodné podmienky
                      </Link>
                      ).
                    </span>
                  </label>
                )}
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
          <CreateWeddingForm baseHost={baseHost} />
        </section>
      </div>
      <SiteFooter />
    </main>
  );
}
