import Link from "next/link";

import { operator } from "../lib/operator";
import PageBackdrop from "./PageBackdrop";
import SiteFooter from "./SiteFooter";

const features = (baseHost: string) => [
  { icon: "💌", title: "Pozvánky a RSVP", text: "Každá pozvánka má vlastný kód, hostia potvrdia účasť online." },
  { icon: "📋", title: "Zoznam hostí", text: "Kategórie, stravovanie, poznámky — všetko na jednom mieste." },
  { icon: "🪑", title: "Zasadací poriadok", text: "Stoly a miesta ťahaním myšou, aj s mapou sály." },
  { icon: "🎵", title: "Playlist", text: "Hostia navrhujú a hlasujú za pesničky, DJ má vlastný prístup." },
  { icon: "🎨", title: "Vlastný dizajn", text: "Farby, písmo a obsah stránky si upravíte v editore." },
  { icon: "🔗", title: "Vlastná adresa", text: `Stránka na adrese vasa-svadba.${baseHost}, pripravená na zdieľanie.` },
];

/**
 * Úvodná stránka hlavnej domény (bez svadby) — predstavenie produktu
 * a vstup do registrácie / účtu.
 */
export default function Landing({
  loggedIn,
  price,
  baseHost,
}: {
  loggedIn: boolean;
  price?: string;
  baseHost: string;
}) {
  const primary = loggedIn
    ? { href: "/moje-svadby", label: "Moje svadby" }
    : { href: "/registracia", label: "Vytvoriť svadobnú stránku" };

  return (
    <main className="relative isolate flex-1">
      <PageBackdrop />

      <nav className="max-w-5xl mx-auto flex items-center justify-between gap-3 px-4 sm:px-6 py-4">
        <span className="font-serif text-xl tracking-wide text-brand-900">{operator().product}</span>
        <span className="flex items-center gap-2">
          <Link
            href="/save-the-date"
            className="hidden sm:inline-flex items-center min-h-11 px-4 py-2 rounded-full text-brand-800 text-sm font-medium hover:bg-white/60 transition-colors"
          >
            Odpočet zadarmo
          </Link>
          <Link
            href="/planovac"
            className="hidden sm:inline-flex items-center min-h-11 px-4 py-2 rounded-full text-brand-800 text-sm font-medium hover:bg-white/60 transition-colors"
          >
            Plánovač zadarmo
          </Link>
          {!loggedIn && (
            <Link
              href="/login"
              className="inline-flex items-center min-h-11 px-4 py-2 rounded-full bg-white/80 border border-brand-200 text-brand-800 text-sm font-medium shadow-sm hover:bg-white transition-colors"
            >
              Prihlásiť sa
            </Link>
          )}
        </span>
      </nav>

      <section className="max-w-3xl mx-auto px-6 pt-16 pb-20 text-center">
        <p className="text-xs uppercase tracking-[0.3em] text-brand-700">Pre snúbencov</p>
        <h1 className="font-serif text-5xl md:text-6xl text-brand-900 mt-4 leading-tight">
          Vaša svadba na jednom mieste
        </h1>
        <p className="mt-6 text-lg text-slate-600 leading-relaxed">
          Svadobná stránka pre hostí, potvrdzovanie účasti, zoznam hostí, zasadací poriadok
          aj playlist. Založíte ju za pár minút.
        </p>
        {price && (
          <p className="mt-4 text-sm text-slate-500">
            Pripravíte ju zadarmo, zverejnenie stojí jednorazovo <strong>{price}</strong> — natrvalo.
          </p>
        )}
        <Link
          href={primary.href}
          className="mt-10 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-brand-600 text-white font-medium shadow-lg shadow-brand-500/20 hover:bg-brand-700 active:scale-95 transition-all"
        >
          {primary.label} <span aria-hidden="true">→</span>
        </Link>
      </section>

      <section className="max-w-5xl mx-auto px-6 pb-10 grid gap-4">
        <Link
          href="/save-the-date"
          className="group flex flex-col sm:flex-row sm:items-center gap-4 rounded-3xl bg-gradient-to-r from-rose-100 via-white to-sky-100 border border-white shadow-lg p-5 sm:p-6 hover:shadow-xl transition"
        >
          <span className="text-4xl" aria-hidden="true">
            ⏳
          </span>
          <span className="flex-1">
            <span className="block text-xs uppercase tracking-[0.25em] text-rose-600 font-medium">Zadarmo · bez registrácie</span>
            <span className="block font-serif text-2xl text-brand-900 mt-1">Svadobný odpočet a Save the Date</span>
            <span className="block text-sm text-slate-600 mt-1">
              Vyberte si dizajn, pridajte fotku a zdieľajte vlastný odkaz s hosťami aj na Instagrame.
            </span>
          </span>
          <span className="inline-flex items-center gap-2 self-start sm:self-center min-h-11 px-5 rounded-full bg-slate-900 text-white text-sm font-medium group-hover:bg-slate-800">
            Vytvoriť <span aria-hidden="true">→</span>
          </span>
        </Link>
        <Link
          href="/planovac"
          className="group flex flex-col sm:flex-row sm:items-center gap-4 rounded-3xl bg-gradient-to-r from-emerald-100 via-white to-brand-100 border border-white shadow-lg p-5 sm:p-6 hover:shadow-xl transition"
        >
          <span className="text-4xl" aria-hidden="true">
            📋
          </span>
          <span className="flex-1">
            <span className="block text-xs uppercase tracking-[0.25em] text-emerald-700 font-medium">Zadarmo · bez registrácie</span>
            <span className="block font-serif text-2xl text-brand-900 mt-1">Svadobný checklist a rozpočet</span>
            <span className="block text-sm text-slate-600 mt-1">
              Úlohy s odporúčaným plánom a rozpočet prepojený s úlohami. Keď si založíte stránku, všetko sa presunie do nej.
            </span>
          </span>
          <span className="inline-flex items-center gap-2 self-start sm:self-center min-h-11 px-5 rounded-full bg-slate-900 text-white text-sm font-medium group-hover:bg-slate-800">
            Začať <span aria-hidden="true">→</span>
          </span>
        </Link>
      </section>

      <section className="max-w-5xl mx-auto px-6 pb-24 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features(baseHost).map((f) => (
          <div
            key={f.title}
            className="bg-white/80 backdrop-blur rounded-2xl border border-brand-100 shadow-sm p-5"
          >
            <p className="text-2xl" aria-hidden="true">
              {f.icon}
            </p>
            <h2 className="font-serif text-xl text-brand-900 mt-2">{f.title}</h2>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">{f.text}</p>
          </div>
        ))}
      </section>

      <SiteFooter />
    </main>
  );
}
