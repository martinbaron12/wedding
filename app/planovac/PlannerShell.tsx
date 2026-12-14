import Link from "next/link";

import PageBackdrop from "@/app/components/PageBackdrop";
import SiteFooter from "@/app/components/SiteFooter";
import { operator } from "@/app/lib/operator";

import PlannerLink from "./PlannerLink";

const TABS = [
  { key: "checklist", href: "/planovac", label: "Checklist", emoji: "✅" },
  { key: "budget", href: "/planovac/rozpocet", label: "Rozpočet", emoji: "💶" },
] as const;

/** Lišta bezplatného plánovača — namiesto administrácie svadby. */
export default function PlannerShell({
  active,
  token,
  loggedIn,
  children,
}: {
  active?: "checklist" | "budget";
  token?: string;
  loggedIn: boolean;
  children: React.ReactNode;
}) {
  return (
    <>
      <div className="relative z-40 bg-white/75 backdrop-blur-md border-b border-white/80 shadow-sm shadow-brand-500/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3 flex-wrap">
          <p className="min-w-0 truncate">
            <Link href="/" className="font-serif text-xl text-brand-900 hover:text-brand-600 transition-colors">
              {operator().product}
            </Link>
            <span className="hidden sm:inline ml-2 text-[11px] uppercase tracking-wider text-slate-400">plánovač zadarmo</span>
          </p>
          {active && (
            <nav aria-label="Plánovač" className="order-last sm:order-none w-full sm:w-auto flex gap-1 rounded-full bg-slate-100/80 p-1">
              {TABS.map((t) => (
                <Link
                  key={t.key}
                  href={t.href}
                  aria-current={active === t.key ? "page" : undefined}
                  className={`flex-1 sm:flex-none text-center px-4 py-1.5 rounded-full text-sm transition-all ${
                    active === t.key ? "bg-white shadow-sm text-brand-900 font-semibold" : "text-slate-600 hover:text-brand-800"
                  }`}
                >
                  <span aria-hidden="true">{t.emoji}</span> {t.label}
                </Link>
              ))}
            </nav>
          )}
          <div className="flex items-center gap-2 shrink-0">
            {token && <PlannerLink token={token} />}
            {token && (
              <Link
                href={loggedIn ? "/moje-svadby" : "/registracia"}
                className="inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full bg-brand-600 text-white text-sm font-medium shadow-sm hover:bg-brand-700 transition-colors"
              >
                <span className="hidden md:inline">Vytvoriť svadobnú stránku</span>
                <span className="md:hidden">Svadobná stránka</span>
                <span aria-hidden="true">→</span>
              </Link>
            )}
          </div>
        </div>
      </div>
      <main className="relative isolate flex-1 pt-8 pb-24 px-4 sm:px-6">
        <PageBackdrop />
        <div className="max-w-6xl mx-auto">{children}</div>
      </main>
      <SiteFooter />
    </>
  );
}
