import { cookies } from "next/headers";

import { requireWedding } from "./wedding";

/**
 * Auth model pre /admin časť svadobnej appky.
 *
 *   admin → plný prístup (hostia / pozvánky / seating / music admin)
 *   dj    → iba music admin akcie (presuny statusu, mazanie pesničiek)
 *   null  → verejný návštevník (home, confirmation, /music len na čítanie)
 *
 * Dôvod shared-secret modelu (nie JWT / Auth.js / externý IdP):
 *  - svadobný admin tool, 2 „používatelia" (my dvaja + DJ), žiadne PII
 *  - env premenné sú jediný zdroj pravdy pre heslo
 *  - cookie je httpOnly + sameSite=strict + secure (v produkcii) →
 *    bezpečné aj pri XSS v inom tabe
 *  - minimum závislostí, nula migrácií, nula sessions tabuliek
 *
 * Cookie hodnota je **samotné heslo** (jednoduchá, revokovateľná zmenou
 * env). Vďaka httpOnly ju JS v klientovi nikdy nevidí, takže sa k nej
 * nedá dostať cez XSS v inom nenbezpečnom skripte.
 */

export type Role = "admin" | "dj";

export const AUTH_COOKIE = "wedding_auth";

/**
 * Pre dané heslo zistí rolu — porovnáva s env premennými. Vracia `null`
 * ak heslo nie je ani admin ani dj (resp. ak príslušná env nie je
 * nastavená).
 *
 * Prečo oddelené porovnania a nie jedno zjednotené pole hesiel? Lebo
 * chceme vedieť **ktorá** rola bola rozpoznaná a vracať ju volajúcemu.
 */
export function resolveRoleFromPassword(password: string): Role | null {
  if (!password) return null;
  const admin = process.env.ADMIN_PASSWORD;
  const dj = process.env.DJ_PASSWORD;
  if (admin && password === admin) return "admin";
  if (dj && password === dj) return "dj";
  return null;
}

/**
 * Prečítaj aktuálnu rolu z cookies (server-side only — používa next/headers).
 * Vracia `null` ak cookie chýba alebo nesedí so žiadnym heslom v env.
 *
 * Toto je **jediný zdroj pravdy** o tom, kto je prihlásený. Volaj z:
 *  - server components (napr. `/music/page.tsx` zisťuje či ukázať admin UI)
 *  - server actions (mutácie overujú rolu pred úpravou DB)
 *  - middleware (NIE — middleware beží na edge a používa iný `cookies()`,
 *    tam parsujeme ručne; viď `middleware.ts`).
 */
export async function getCurrentRole(): Promise<Role | null> {
  const store = await cookies();
  const value = store.get(AUTH_COOKIE)?.value;
  if (!value) return null;
  return resolveRoleFromPassword(value);
}

/**
 * Vyhodí Error ak volajúci nie je admin a vráti ID svadby, s ktorou
 * pracuje (podľa hostu, viď app/lib/wedding.ts). Volaj na začiatku každej
 * admin server action / načítania admin dát a ID použi v každom dotaze.
 *
 * Pozn.: heslo je zatiaľ spoločné (env), účty per svadba prídu v kroku 3.
 */
export async function requireAdmin(): Promise<number> {
  const role = await getCurrentRole();
  if (role !== "admin") {
    throw new Error("Nemáš oprávnenie na túto akciu (vyžaduje sa admin).");
  }
  return (await requireWedding()).id;
}

/**
 * Admin aj DJ. Používa sa pre music admin akcie — DJ smie meniť statusy
 * pesničiek, admin smie navyše všetko ostatné. Vracia ID svadby.
 */
export async function requireAdminOrDj(): Promise<number> {
  const role = await getCurrentRole();
  if (role !== "admin" && role !== "dj") {
    throw new Error("Nemáš oprávnenie na túto akciu (vyžaduje sa admin alebo DJ).");
  }
  return (await requireWedding()).id;
}
