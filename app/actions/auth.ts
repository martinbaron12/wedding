"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  AUTH_COOKIE,
  resolveRoleFromPassword,
  type Role,
} from "@/app/lib/auth";

/**
 * Pokus o prihlásenie zadaným heslom.
 *
 * Vracia:
 *  - `{ ok: true, role, redirectTo }` ak heslo sedí (nastavilo sa cookie)
 *  - `{ ok: false, error }` ak heslo nesedí (cookie sa nenastavilo)
 *
 * Dôležité: `redirect(...)` tu nevoláme — necháme to na klientskú stranu
 * (useRouter.push), aby sme mohli zobraziť error state v tej istej
 * stránke bez full reloadu v prípade zlého hesla.
 *
 * `redirectTo` dedujeme z role: admin → /guests (hlavný admin dashboard),
 * dj → /music (jediná stránka, kde DJ niečo spravuje).
 */
export async function loginAction(
  password: string,
  nextPath?: string,
): Promise<
  | { ok: true; role: Role; redirectTo: string }
  | { ok: false; error: string }
> {
  const role = resolveRoleFromPassword(password);
  if (!role) {
    return { ok: false, error: "Nesprávne heslo." };
  }

  const store = await cookies();
  store.set(AUTH_COOKIE, password, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    // 30 dní — pre svadobný tool stačí; zároveň to nie je „večné",
    // takže opustený laptop v kaviarni sa po mesiaci sám odhlási.
    maxAge: 60 * 60 * 24 * 30,
  });

  // Admin má default /guests (najčastejší vstupný bod), DJ len /music.
  // `nextPath` z query-stringu použijeme len ak je rozumný a dovolený
  // pre danú rolu (admin má všetky stránky, DJ len /music).
  const defaultForRole = role === "admin" ? "/guests" : "/music";
  const redirectTo =
    nextPath && isSafeNextPath(nextPath, role) ? nextPath : defaultForRole;

  return { ok: true, role, redirectTo };
}

/**
 * Zmaže auth cookie a presmeruje na home. Volá sa z tlačidla „Odhlásiť"
 * v admin pages.
 *
 * `redirect` tu voláme priamo (nie z klienta), aby po logoute bola nová
 * server-render stránka hneď bez cookie.
 */
export async function logoutAction(): Promise<never> {
  const store = await cookies();
  store.delete(AUTH_COOKIE);
  redirect("/");
}

/**
 * Whitelist kontrola `next` parametra, aby sa dalo bezpečne presmerovať:
 *  - musí začínať "/" (žiadne externé URL)
 *  - nesmie začínať "//" (ochrana proti protocol-relative URL)
 *  - DJ nesmie ísť na admin-only cesty (iba /music a verejné stránky)
 */
function isSafeNextPath(path: string, role: Role): boolean {
  if (!path.startsWith("/")) return false;
  if (path.startsWith("//")) return false;

  if (role === "dj") {
    const adminOnly = ["/guests", "/invitations", "/seating"];
    if (adminOnly.some((p) => path === p || path.startsWith(p + "/"))) {
      return false;
    }
  }
  return true;
}
