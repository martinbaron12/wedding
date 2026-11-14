import Link from "next/link";

import PageBackdrop from "./PageBackdrop";

/**
 * Čo vidí hosť na svadbe, ktorá ešte nie je zverejnená (nezaplatená pri
 * zapnutom predaji, app/lib/billing.ts). Členovia svadby vidia normálny obsah.
 */
export default function ComingSoon({ name }: { name: string }) {
  return (
    <main className="relative isolate flex-1 min-h-screen flex items-center justify-center px-6 py-16">
      <PageBackdrop />
      <div className="max-w-md text-center">
        <p className="text-xs uppercase tracking-[0.3em] text-brand-700">Stránka sa pripravuje</p>
        <h1 className="font-serif text-4xl md:text-5xl text-brand-900 mt-4 leading-tight">{name}</h1>
        <p className="mt-6 text-slate-600 leading-relaxed">
          Svadobná stránka ešte nie je zverejnená. Skúste to prosím neskôr.
        </p>
        <Link
          href="/login"
          className="mt-10 inline-block text-sm text-slate-400 hover:text-brand-700 transition-colors"
        >
          Prihlásenie pre organizátorov
        </Link>
      </div>
    </main>
  );
}
