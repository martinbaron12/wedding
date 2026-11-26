import type { Metadata } from "next";
import Link from "next/link";

import { requirePlatformAdminPage } from "@/app/lib/auth";
import { operator } from "@/app/lib/operator";
import { templateById } from "@/app/odpocet/lib/designs";
import { LANG_FLAGS, LANG_LABELS } from "@/app/odpocet/lib/i18n";
import { getTemplateCatalog } from "@/app/odpocet/lib/template-settings";

import { setCountdownInternalAction } from "./actions";
import DailyChart from "./DailyChart";
import { getDaily, getInternal, getLangs, getRecent, getSummary, getTopTemplates, getTopViewed, getUpcoming, type CountRow, type LinkRow } from "./metrics";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const RANGES = [7, 30, 90] as const;

type Props = { searchParams: Promise<{ d?: string }> };

/** Platformový admin — zatiaľ metriky Save the Date a odpočtu. */
export default async function AdminPage({ searchParams }: Props) {
  await requirePlatformAdminPage("/admin");
  const { d } = await searchParams;
  const days = RANGES.find((r) => String(r) === d) ?? 30;

  const [summary, daily, templates, langs, topViewed, recent, upcoming, internal, catalog] = await Promise.all([
    getSummary(),
    getDaily(days),
    getTopTemplates(),
    getLangs(),
    getTopViewed(),
    getRecent(),
    getUpcoming(),
    getInternal(),
    getTemplateCatalog(),
  ]);

  const templateName = (id: string) => catalog.find((e) => e.id === id)?.custom?.name ?? templateById(id)?.name ?? id;
  const langName = (l: string) => (l in LANG_LABELS ? `${LANG_FLAGS[l as keyof typeof LANG_FLAGS]} ${LANG_LABELS[l as keyof typeof LANG_LABELS]}` : l);
  const pct = (n: number) => (summary.total ? `${Math.round((n / summary.total) * 100)} %` : "–");
  const rangeTotal = daily.reduce((a, r) => a + r.std + r.countdown, 0);

  return (
    <main className="flex-1 bg-slate-50">
      <nav className="border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link href="/" className="font-serif text-xl text-slate-900">
            {operator().product}
          </Link>
          <span className="rounded-full bg-slate-900 text-white text-xs font-semibold px-2.5 py-1">Admin</span>
          <div className="flex flex-wrap gap-1 text-sm">
            <span className="min-h-9 inline-flex items-center px-3 rounded-full bg-slate-100 font-medium text-slate-900">📊 Metriky</span>
            <Link href="/save-the-date/admin" className="min-h-9 inline-flex items-center px-3 rounded-full text-slate-600 hover:bg-slate-100">
              💌 Šablóny Save the Date
            </Link>
            <Link href="/odpocet/admin" className="min-h-9 inline-flex items-center px-3 rounded-full text-slate-600 hover:bg-slate-100">
              ⏳ Šablóny odpočtu
            </Link>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid gap-6">
        <header>
          <h1 className="font-serif text-3xl text-slate-900">Save the Date a odpočet</h1>
          <p className="text-sm text-slate-500 mt-1">
            Bezplatné odkazy z /save-the-date a /odpocet. Čísla sú živé z databázy, dni v slovenskom čase. Bez interných odkazov
            {summary.internal ? ` (${summary.internal} skrytých — dole)` : ""}: čo vytvoríš prihlásený ako admin, sa nepočíta, a tvoje otvorenia sa nerátajú do načítaní.
          </p>
        </header>

        {/* Hlavné čísla */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Vytvorených spolu" value={summary.total} sub={`${summary.std} Save the Date · ${summary.countdown} odpočtov`} />
          <Stat label="Za posledných 7 dní" value={summary.d7} sub={`za 24 h: ${summary.d1} · za 30 dní: ${summary.d30}`} />
          <Stat label="Načítaní odkazov" value={summary.views} sub={`${summary.viewed} z ${summary.total} odkazov niekto otvoril`} />
          <Stat label="Svadby pred nami" value={summary.upcoming} sub={`${summary.total - summary.upcoming} už po svadbe`} />
        </section>

        {/* Vytvorené po dňoch */}
        <section className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <h2 className="font-semibold text-slate-900">Vytvorené po dňoch</h2>
              <p className="text-sm text-slate-500 mt-0.5">
                {rangeTotal} za posledných {days} dní
              </p>
            </div>
            <div className="flex rounded-full bg-slate-100 p-1 text-sm" role="group" aria-label="Obdobie">
              {RANGES.map((r) => (
                <Link
                  key={r}
                  href={`/admin?d=${r}`}
                  scroll={false}
                  aria-current={r === days ? "true" : undefined}
                  className={`min-h-9 inline-flex items-center px-3.5 rounded-full font-medium ${r === days ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
                >
                  {r} dní
                </Link>
              ))}
            </div>
          </div>
          <DailyChart rows={daily} />
        </section>

        <section className="grid gap-6 lg:grid-cols-3">
          <Card title="Ako ich robia" note="Režim editora pri vytvorení">
            <Bars
              total={summary.total}
              rows={[
                { key: "✨ Zo šablóny", count: summary.template },
                { key: "▤ Stránka z blokov", count: summary.blocks },
                { key: "🖼 Voľný plagát", count: summary.canvas },
              ]}
            />
          </Card>
          <Card title="Druh" note="Save the Date alebo odpočet do svadby">
            <Bars
              total={summary.total}
              rows={[
                { key: "💌 Save the Date", count: summary.std },
                { key: "⏳ Odpočet", count: summary.countdown },
              ]}
            />
            <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-2xl bg-slate-50 p-3">
                <dt className="text-slate-500">S vlastnou fotkou</dt>
                <dd className="text-lg font-semibold text-slate-900 tabular-nums">
                  {summary.photo} <span className="text-sm font-normal text-slate-500">· {pct(summary.photo)}</span>
                </dd>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3">
                <dt className="text-slate-500">Upravené po vytvorení</dt>
                <dd className="text-lg font-semibold text-slate-900 tabular-nums">
                  {summary.edited} <span className="text-sm font-normal text-slate-500">· {pct(summary.edited)}</span>
                </dd>
              </div>
            </dl>
          </Card>
          <Card title="Jazyk pre hostí" note="Jazyk obsahu odkazu">
            <Bars total={summary.total} rows={langs.map((r) => ({ ...r, key: langName(r.key) }))} />
          </Card>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <Card title="Najpoužívanejšie šablóny" note={`Z ${summary.template} návrhov zo šablóny`}>
            <Bars total={summary.template} rows={templates.map((r) => ({ ...r, key: templateName(r.key) }))} />
          </Card>
          <Card title="Najviac otvárané odkazy" note="Počet načítaní stránky — vrátane autora a náhľadov pri zdieľaní">
            <LinkTable rows={topViewed} show="views" empty="Zatiaľ nikto neotvoril žiadny odkaz." />
          </Card>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <Card title="Najnovšie" note="Posledných 10 vytvorených">
            <LinkTable rows={recent} show="created" empty="Zatiaľ nič." />
          </Card>
          <Card title="Svadby v najbližších 30 dňoch" note="Podľa dátumu svadby">
            <LinkTable rows={upcoming} show="event" empty="Žiadna svadba v najbližších 30 dňoch." />
          </Card>
        </section>

        {internal.length > 0 && (
          <section>
            <Card title={`Interné — nerátajú sa (${summary.internal})`} note="Vytvorené prihláseným adminom alebo skryté ručne. Tlačidlom ich vrátiš do metrík.">
              <LinkTable rows={internal} show="created" empty="" internal />
            </Card>
          </section>
        )}
      </div>
    </main>
  );
}

function Stat({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-semibold text-slate-900 tabular-nums">{value.toLocaleString("sk-SK")}</p>
      <p className="mt-1 text-xs text-slate-500">{sub}</p>
    </div>
  );
}

function Card({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 min-w-0">
      <h2 className="font-semibold text-slate-900">{title}</h2>
      {note && <p className="text-sm text-slate-500 mt-0.5">{note}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}

/** Vodorovné pruhy jednej veličiny — jedna farba, hodnota textom. */
function Bars({ rows, total }: { rows: CountRow[]; total: number }) {
  if (!rows.length || !total) return <p className="text-sm text-slate-400">Zatiaľ žiadne dáta.</p>;
  const max = Math.max(...rows.map((r) => r.count), 1);
  return (
    <ul className="grid gap-2.5">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 items-baseline text-sm">
          <span className="truncate text-slate-700">{r.key}</span>
          <span className="tabular-nums text-slate-900 font-medium">
            {r.count} <span className="text-slate-400 font-normal">· {Math.round((r.count / total) * 100)} %</span>
          </span>
          <span className="col-span-2 h-2 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
            <span className="block h-full rounded-full bg-[#2a78d6]" style={{ width: `${(r.count / max) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

const MODE_ICON: Record<string, string> = { template: "✨", blocks: "▤", canvas: "🖼" };
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("sk-SK", { day: "numeric", month: "numeric", year: "numeric", timeZone: "Europe/Bratislava" });
const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString("sk-SK", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bratislava" });

function LinkTable({ rows, show, empty, internal = false }: { rows: LinkRow[]; show: "views" | "created" | "event"; empty: string; internal?: boolean }) {
  if (!rows.length) return <p className="text-sm text-slate-400">{empty}</p>;
  return (
    <div className="-mx-2 overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-slate-500">
            <th className="font-medium px-2 py-1.5">Odkaz</th>
            <th className="font-medium px-2 py-1.5">Druh</th>
            <th className="font-medium px-2 py-1.5 text-right">{show === "views" ? "Načítania" : show === "created" ? "Vytvorené" : "Svadba"}</th>
            <th className="px-1 py-1.5">
              <span className="sr-only">Akcia</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.slug} className="border-t border-slate-100">
              <td className="px-2 py-2 max-w-0 w-full">
                <a href={`/odpocet/${r.slug}`} target="_blank" rel="noreferrer" className="block truncate text-slate-900 hover:underline">
                  {[r.name1, r.name2].filter(Boolean).join(" & ") || r.slug}
                </a>
                <span className="block truncate text-xs text-slate-400">/odpocet/{r.slug}</span>
              </td>
              <td className="px-2 py-2 whitespace-nowrap text-slate-600" title={r.mode}>
                {MODE_ICON[r.mode] ?? ""} {r.kind === "save-the-date" ? "STD" : "Odpočet"}
              </td>
              <td className="px-2 py-2 whitespace-nowrap text-right tabular-nums text-slate-900">
                {show === "views" ? r.views : show === "created" ? fmtDateTime(r.createdAt) : fmtDate(r.eventAt)}
              </td>
              <td className="px-1 py-2 text-right">
                <form action={setCountdownInternalAction.bind(null, r.slug, !internal)}>
                  <button
                    type="submit"
                    title={internal ? "Vrátiť do metrík" : "Skryť z metrík (napr. môj test)"}
                    className="min-h-8 px-2.5 rounded-full text-xs text-slate-500 hover:text-slate-900 hover:bg-slate-100 whitespace-nowrap"
                  >
                    {internal ? "↩ Vrátiť" : "Skryť"}
                  </button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
