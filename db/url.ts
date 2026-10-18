/**
 * Ktorá databáza sa použije — jediné miesto, kde sa o tom rozhoduje.
 *
 *  - lokálne (.env.local má obe premenné) → DATABASE_DEV_URL (Neon vetva DEV),
 *    takže dev server, migrácie aj skripty nikdy omylom nesiahnu na produkciu
 *  - Vercel (má iba DATABASE_URL) → produkcia. DATABASE_DEV_URL tam
 *    NENASTAVOVAŤ.
 *  - DB_TARGET=prod vynúti produkciu aj lokálne (`npm run db:migrate:prod`)
 */
export function databaseUrl(): string {
  const forceProd = process.env.DB_TARGET === "prod";
  const url = (!forceProd && process.env.DATABASE_DEV_URL) || process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL nie je nastavená. Pridajte ju do .env.local (Neon connection string).",
    );
  }
  return url;
}

/** Na výpis v skriptoch — iba host a či ide o DEV, nikdy nie heslo. */
export function databaseLabel(): string {
  const url = databaseUrl();
  const env = url === process.env.DATABASE_DEV_URL ? "DEV" : "PRODUKCIA";
  return `${env} (${new URL(url).host})`;
}
