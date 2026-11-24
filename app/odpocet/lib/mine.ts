/**
 * Zoznam odpočtov vytvorených v tomto prehliadači (localStorage) — iba
 * pohodlie, aby sa človek vedel vrátiť k úpravám. Zdrojom pravdy je DB.
 */

export type MineItem = { slug: string; token: string; title: string; date: string; createdAt: number };

const KEY = "nasden:odpocty";

export function readMine(): MineItem[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x) => x && typeof x.slug === "string" && typeof x.token === "string") : [];
  } catch {
    return [];
  }
}

export function saveMine(item: MineItem): void {
  try {
    const rest = readMine().filter((x) => x.slug !== item.slug);
    localStorage.setItem(KEY, JSON.stringify([item, ...rest].slice(0, 20)));
  } catch {
    /* súkromné okno / zablokované úložisko */
  }
}

export function removeMine(slug: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(readMine().filter((x) => x.slug !== slug)));
  } catch {
    /* nič */
  }
}

export function mineToken(slug: string): string | null {
  return readMine().find((x) => x.slug === slug)?.token ?? null;
}
