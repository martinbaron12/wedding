/**
 * Údaje prevádzkovateľa (predávajúceho) — zobrazujú sa v obchodných
 * podmienkach, zásadách ochrany osobných údajov, na /kontakt, v pätičke
 * e-mailov a na faktúre (Stripe). Vyplň ich v env premenných (Vercel →
 * Settings → Environment Variables), kým nie sú vyplnené, stránky
 * ukazujú „[doplniť …]“.
 *
 *   OPERATOR_NAME      obchodné meno, napr. „Ján Novák“ alebo „Svadba s.r.o.“
 *   OPERATOR_ADDRESS   sídlo / miesto podnikania
 *   OPERATOR_ICO       IČO
 *   OPERATOR_DIC       DIČ (voliteľné)
 *   OPERATOR_IC_DPH    IČ DPH (iba platca DPH; bez neho „Nie som platiteľ DPH“)
 *   OPERATOR_REGISTER  zápis v registri, napr. „Živnostenský register OÚ Bratislava, č. …“
 *   SUPPORT_EMAIL      kontaktný e-mail pre zákazníkov
 *   PRODUCT_NAME       názov služby (predvolene „Svadobná stránka“)
 */

function env(name: string): string | null {
  return process.env[name]?.trim() || null;
}

function filled(name: string, label: string): string {
  return env(name) ?? `[doplniť ${label}]`;
}

export function operator() {
  return {
    name: filled("OPERATOR_NAME", "obchodné meno"),
    address: filled("OPERATOR_ADDRESS", "adresu sídla"),
    ico: filled("OPERATOR_ICO", "IČO"),
    dic: env("OPERATOR_DIC"),
    icDph: env("OPERATOR_IC_DPH"),
    register: filled("OPERATOR_REGISTER", "zápis v registri"),
    email: filled("SUPPORT_EMAIL", "kontaktný e-mail"),
    product: env("PRODUCT_NAME") ?? "Svadobná stránka",
  };
}

/** Sú vyplnené všetky povinné údaje? (Na upozornenie pred spustením predaja.) */
export function operatorComplete(): boolean {
  return ["OPERATOR_NAME", "OPERATOR_ADDRESS", "OPERATOR_ICO", "OPERATOR_REGISTER", "SUPPORT_EMAIL"].every(
    (n) => env(n) !== null,
  );
}

/** Dátum účinnosti podmienok — pri zmene textu ho zvýš. */
export const LEGAL_EFFECTIVE_FROM = "17. 11. 2026";
