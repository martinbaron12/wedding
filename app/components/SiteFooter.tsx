import Link from "next/link";

import { operator } from "@/app/lib/operator";

/** Pätička platformy: právne stránky a kontakt (landing, registrácia, účet, právne stránky). */
export default function SiteFooter() {
  const op = operator();
  return (
    <footer className="relative max-w-5xl w-full mx-auto px-6 py-8 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <p>
        © {new Date().getFullYear()} {op.product}
      </p>
      <nav className="flex flex-wrap gap-x-5 gap-y-2">
        <Link href="/obchodne-podmienky" className="hover:text-brand-700 transition-colors">
          Obchodné podmienky
        </Link>
        <Link href="/ochrana-osobnych-udajov" className="hover:text-brand-700 transition-colors">
          Ochrana osobných údajov
        </Link>
        <Link href="/kontakt" className="hover:text-brand-700 transition-colors">
          Kontakt
        </Link>
      </nav>
    </footer>
  );
}
