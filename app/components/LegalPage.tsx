import Link from "next/link";

import PageBackdrop from "./PageBackdrop";
import SiteFooter from "./SiteFooter";

/**
 * Rám právnych stránok (obchodné podmienky, ochrana osobných údajov,
 * kontakt). Obsah sa štýluje cez `.legal` triedy nižšie — stačí písať
 * obyčajné <h2>, <p>, <ul>.
 */
export default function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="relative isolate flex-1 min-h-screen flex flex-col">
      <PageBackdrop />
      <div className="flex-1 w-full max-w-3xl mx-auto px-6 pt-10 pb-12">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-brand-700 transition-colors"
        >
          ← Späť na hlavnú
        </Link>
        <article className="mt-6 bg-white rounded-3xl shadow-xl border border-brand-100 px-6 py-8 sm:px-10 sm:py-10 text-sm text-slate-700 leading-relaxed [&_h2]:font-serif [&_h2]:text-xl [&_h2]:text-brand-900 [&_h2]:mt-8 [&_h2]:mb-3 [&_p]:my-3 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:my-1 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-brand-700 [&_a]:underline">
          <h1 className="font-serif text-3xl sm:text-4xl text-brand-900">{title}</h1>
          {updated && <p className="!mt-2 text-xs text-slate-400">Účinné od {updated}</p>}
          {children}
        </article>
      </div>
      <SiteFooter />
    </main>
  );
}
