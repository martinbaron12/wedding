/**
 * Slug svadby = subdoména (`<slug>.tvojadomena.sk`). Zdieľané klientom
 * (návrh adresy pri písaní názvu) aj serverom (validácia).
 */

/** Subdomény, ktoré nesmú dostať svadby (služby, budúce stránky produktu). */
const RESERVED = new Set([
  "www", "app", "api", "admin", "mail", "smtp", "static", "assets", "cdn",
  "login", "auth", "help", "support", "blog", "status", "dev", "staging", "test",
]);

/** „Peťka & Maťko“ → `petka-matko` */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
}

/** Chybová hláška pre neplatný slug, alebo `null` ak je v poriadku. */
export function slugProblem(slug: string): string | null {
  if (slug.length < 3 || slug.length > 40) return "Adresa musí mať 3 až 40 znakov.";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    return "Adresa môže obsahovať iba malé písmená bez diakritiky, číslice a pomlčky.";
  }
  if (RESERVED.has(slug)) return "Táto adresa je rezervovaná, vyber si inú.";
  return null;
}
