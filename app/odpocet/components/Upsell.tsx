import Link from "next/link";

import type { UI, UiLang } from "../lib/i18n";
import { WEDDING_SITE_READY } from "../lib/launch";

/** Pozvánka na celú svadobnú stránku — kým nie je spustená, iba „pripravujeme“. */
export default function Upsell({ t, product }: { t: (typeof UI)[UiLang]; product: string }) {
  const body = (
    <>
      <p className="text-xs uppercase tracking-[0.25em] text-white/70">{t.upsellKicker}</p>
      <h3 className="font-serif text-2xl sm:text-3xl mt-2">{t.upsellTitle}</h3>
      <p className="mt-2 text-white/80 max-w-2xl">{t.upsellText}</p>
    </>
  );
  if (!WEDDING_SITE_READY) {
    return (
      <div className="block rounded-[28px] bg-gradient-to-br from-brand-600 to-brand-800 text-white p-6 sm:p-8 shadow-xl">
        {body}
        <span className="mt-5 inline-flex items-center gap-2 min-h-11 px-5 rounded-full bg-white/15 border border-white/30 text-white font-medium text-sm">
          {t.upsellSoon}
        </span>
      </div>
    );
  }
  return (
    <Link
      href="/"
      className="group block rounded-[28px] bg-gradient-to-br from-brand-600 to-brand-800 text-white p-6 sm:p-8 shadow-xl hover:shadow-2xl transition"
    >
      {body}
      <span className="mt-5 inline-flex items-center gap-2 min-h-11 px-5 rounded-full bg-white text-brand-800 font-medium text-sm">
        {t.upsellCta} {product} <span className="transition group-hover:translate-x-1">→</span>
      </span>
    </Link>
  );
}
