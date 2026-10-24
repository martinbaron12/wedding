"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

export type AdminTab = { href: string; label: string };

/** Je záložka aktívna? `/seating` platí aj pre `/seating/mapa`, `/editor` iba presne. */
function isActive(pathname: string, href: string, tabs: AdminTab[]): boolean {
  if (pathname === href) return true;
  if (!pathname.startsWith(`${href}/`)) return false;
  // Podstránka, ktorá má vlastnú záložku (/editor/potvrdenie), patrí jej.
  return !tabs.some((t) => t.href !== href && (pathname === t.href || pathname.startsWith(`${t.href}/`)));
}

/**
 * Záložky admin navigácie. Na úzkej obrazovke sa dajú posúvať do strany
 * a aktívna sa po načítaní posunie do viditeľnej časti.
 */
export default function AdminTabs({ tabs }: { tabs: AdminTab[] }) {
  const pathname = usePathname();
  const activeRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);

  return (
    <nav
      aria-label="Administrácia"
      className="-mx-1 px-1 flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map((tab) => {
        const active = isActive(pathname, tab.href, tabs);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            ref={active ? activeRef : undefined}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
              active
                ? "bg-brand-600 text-white shadow-md shadow-brand-600/25"
                : "text-slate-600 hover:bg-brand-50 hover:text-brand-800"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
