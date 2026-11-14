import Link from "next/link";

import ComingSoon from "./components/ComingSoon";
import Landing from "./components/Landing";
import PageBlocks from "./components/PageBlocks";
import { canViewWedding, getCurrentRole, getCurrentUser } from "./lib/auth";
import { formatPrice, sellingEnabled } from "./lib/billing";
import { blockAnchor } from "./lib/page-blocks";
import { getPage } from "./lib/page-server";
import { isPlatformHost, requireWedding } from "./lib/wedding";

export default async function Home() {
  // Hlavná doména (bez svadby) → predstavenie produktu.
  if (await isPlatformHost()) {
    return (
      <Landing
        loggedIn={Boolean(await getCurrentUser())}
        price={sellingEnabled() ? formatPrice() : undefined}
      />
    );
  }

  // Odkazy do admin panelu vidí iba prihlásený admin —
  // bežní hostia ich nemajú. Admin sa prihlási cez /login.
  const isAdmin = (await getCurrentRole()) === "admin";

  // Obsah stránky je poskladaný z blokov v admin editore (/editor).
  const wedding = await requireWedding();
  if (!(await canViewWedding(wedding))) return <ComingSoon name={wedding.name} />;
  const page = await getPage(wedding.id);
  const sections = [
    ...page.blocks
      .filter((b) => !b.hidden && b.navLabel)
      .map((b) => ({ href: `#${blockAnchor(b)}`, label: b.navLabel })),
    { href: "/music", label: "Playlist" },
  ];

  return (
    <main id="top" className="flex-1">
      {isAdmin && (
        <>
          {/*
            Mobile-only admin CTA — najvrchnejší prvok stránky (nad nav-om),
            `md:hidden` na desktop kde stačí button v nav-e.
            Nie je sticky (aby nezhromažďoval dva zafixované prvky nad sebou).
            Keď používateľ začne scrollovať, tento banner odíde z viewport-u
            a sticky nav (ktorá tiež obsahuje „Admin panel" button) prevezme jeho úlohu.
            Solid brand-600 + veľký hit target = jasne viditeľný CTA hneď po
            načítaní mobilnej stránky.
          */}
          <Link
            href="/guests"
            className="md:hidden flex items-center justify-center gap-2 bg-brand-600 text-white text-sm font-semibold px-4 py-3 shadow-sm hover:bg-brand-700 active:bg-brand-800 transition-colors"
            aria-label="Admin panel"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4"
              aria-hidden="true"
            >
              <path d="M10 9a3 3 0 100-6 3 3 0 000 6zM6 8a2 2 0 11-4 0 2 2 0 014 0zM1.49 15.326a.78.78 0 01-.358-.442 3 3 0 014.308-3.517 6.484 6.484 0 00-1.905 3.959c-.023.222-.014.442.025.654a4.97 4.97 0 01-2.07-.654zM16.44 15.98a4.97 4.97 0 002.07-.654.78.78 0 00.357-.442 3 3 0 00-4.308-3.517 6.484 6.484 0 011.907 3.96 2.32 2.32 0 01-.026.654zM18 8a2 2 0 11-4 0 2 2 0 014 0zM5.304 16.19a.844.844 0 01-.277-.71 5 5 0 019.947 0 .843.843 0 01-.277.71A6.975 6.975 0 0110 18a6.974 6.974 0 01-4.696-1.81z" />
            </svg>
            <span>Admin panel</span>
            <span aria-hidden="true" className="text-white/70">
              ›
            </span>
          </Link>
        </>
      )}

      {/* NAV */}
      <nav className="sticky top-0 z-30 backdrop-blur-md bg-brand-50/70 border-b border-brand-100">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4">
          <a
            href="#top"
            className="font-serif text-xl tracking-wide text-brand-900 shrink-0"
          >
            {page.navTitle}
          </a>

          {/* Pravá strana: desktop menu / mobile Playlist + „Admin panel" button (iba admin) */}
          <div className="flex items-center gap-3 sm:gap-6">
            <ul className="hidden md:flex items-center gap-6 lg:gap-8 text-sm uppercase tracking-widest text-brand-800">
              {sections.map((s) => (
                <li key={s.href}>
                  <a
                    href={s.href}
                    className="hover:text-brand-500 transition-colors"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>

            {/* Mobile: menu vyššie je skryté, Playlist ponúkneme ako tlačidlo. */}
            <Link
              href="/music"
              className="md:hidden inline-flex items-center gap-1.5 min-h-11 px-3.5 py-2 rounded-full bg-white/80 border border-brand-200 text-brand-800 text-sm font-medium shadow-sm hover:bg-white active:scale-95 transition-all"
            >
              <span aria-hidden="true">🎵</span>
              <span>Playlist</span>
            </Link>

            {isAdmin && (
              <>
                {/*
                  Admin panel — iba pre prihláseného admina, na všetkých šírkach.
                  Predtým bolo skryté v `hidden md:flex` <ul>, takže na mobile
                  sa dalo dostať iba cez drobný underline link v päte.
                  Solid sky button + user ikona pre jasný CTA aj na malých
                  obrazovkách; `min-h-11` (44px) spĺňa Apple/Google hit target.
                */}
                <Link
                  href="/guests"
                  aria-label="Admin panel"
                  className="inline-flex items-center gap-1.5 min-h-11 px-3.5 py-2 rounded-full bg-brand-600 text-white text-sm font-medium shadow-sm shadow-brand-500/20 hover:bg-brand-700 hover:shadow-md active:scale-95 transition-all"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-4 h-4"
                    aria-hidden="true"
                  >
                    <path d="M10 9a3 3 0 100-6 3 3 0 000 6zM6 8a2 2 0 11-4 0 2 2 0 014 0zM1.49 15.326a.78.78 0 01-.358-.442 3 3 0 014.308-3.517 6.484 6.484 0 00-1.905 3.959c-.023.222-.014.442.025.654a4.97 4.97 0 01-2.07-.654zM16.44 15.98a4.97 4.97 0 002.07-.654.78.78 0 00.357-.442 3 3 0 00-4.308-3.517 6.484 6.484 0 011.907 3.96 2.32 2.32 0 01-.026.654zM18 8a2 2 0 11-4 0 2 2 0 014 0zM5.304 16.19a.844.844 0 01-.277-.71 5 5 0 019.947 0 .843.843 0 01-.277.71A6.975 6.975 0 0110 18a6.974 6.974 0 01-4.696-1.81z" />
                  </svg>
                  <span>Admin panel</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <PageBlocks blocks={page.blocks} />
    </main>
  );
}
