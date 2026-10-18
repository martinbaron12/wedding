import { NextResponse, type NextRequest } from "next/server";

/**
 * Proxy (v Next 16 nový názov pre middleware) chráni admin stránky —
 * ak návštevník nemá platné admin cookie, presmerujeme ho na
 * `/login?next=<pôvodná cesta>`.
 *
 * Prečo vlastné porovnávanie hesla v proxy a nie reuse `getCurrentRole`?
 *  - proxy beží pred renderom, oddelene od kódu stránok (bez `next/headers`)
 *  - musí byť rýchla a bez db dotazov
 *  - string compare s env premennou je bezpečný (konštantný v tele requestu;
 *    timing attack na heslo cez proxy je bezvýznamný pri svadobnom
 *    adminovi — útočník by potreboval milióny requestov na náš server
 *    a aj tak by sa dozvedel iba to, či heslo začína písmenom)
 *
 * DJ cookie **nedáva prístup** k admin stránkam — DJ sa dostane len na
 * verejné stránky a /music. Preto porovnávame iba s ADMIN_PASSWORD.
 */
export function proxy(req: NextRequest) {
  const cookie = req.cookies.get("wedding_auth")?.value;
  const adminPassword = process.env.ADMIN_PASSWORD;

  const isAdmin = Boolean(adminPassword && cookie && cookie === adminPassword);

  if (isAdmin) {
    return NextResponse.next();
  }

  // Nie je admin → redirect na login so sprievodným `next` parametrom.
  const url = req.nextUrl.clone();
  const nextPath = req.nextUrl.pathname + req.nextUrl.search;
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(nextPath)}`;

  return NextResponse.redirect(url);
}

/**
 * Matcher: chránené sú iba admin stránky. `/music` zámerne nie je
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
  ],
};
