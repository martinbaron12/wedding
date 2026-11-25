import { NextResponse, type NextRequest } from "next/server";

// Iba konštanta — proxy nesmie ťahať DB ani next/headers z app/lib/auth.ts.
const SESSION_COOKIE = "wedding_session";

/**
 * Proxy (v Next 16 nový názov pre middleware) chráni admin stránky —
 * bez session cookie presmeruje na `/login?next=<pôvodná cesta>`.
 *
 * Je to iba rýchla (optimistická) kontrola bez DB: či session platí a či
 * má prihlásený v tejto svadbe rolu admin, overuje `requireAdminPage` /
 * `requireAdmin` (app/lib/auth.ts) na stránke aj v každej server action.
 */
export function proxy(req: NextRequest) {
  if (req.cookies.has(SESSION_COOKIE)) {
    return NextResponse.next();
  }

  const url = req.nextUrl.clone();
  const nextPath = req.nextUrl.pathname + req.nextUrl.search;
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(nextPath)}`;

  return NextResponse.redirect(url);
}

/**
 * Matcher: chránené sú iba admin stránky (a /moje-svadby — účet na
 * hlavnej doméne). `/music` zámerne nie je
 * tu — je verejná (len prezeranie), admin akcie si overujú rolu
 * v samotných server actions.
 *
 * Ktorú svadbu admin spravuje, rozhoduje host (app/lib/wedding.ts) —
 * cesty sú pre všetky svadby rovnaké, takže matcher sa nemení.
 *
 * Pozn.: Next.js matcher syntax nepodporuje regex alternative, musíme
 * vymenovať cesty explicitne. Sub-cesty (ak by niekedy pribudli) sú
 * zahrnuté cez `/:path*`.
 */
export const config = {
  matcher: [
    "/guests/:path*",
    "/invitations/:path*",
    "/seating/:path*",
    "/design/:path*",
    "/editor/:path*",
    "/nastavenia/:path*",
    "/moje-svadby/:path*",
    "/odpocet/admin/:path*",
    "/save-the-date/admin/:path*",
  ],
};
