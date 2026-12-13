/**
 * Rozpočet svadby — formátovanie súm a odporúčané rozdelenie.
 * Sumy sú všade v centoch (integer), EUR. Bez importov z DB.
 */

import type { CategoryKey } from "./checklist";

const fmt0 = new Intl.NumberFormat("sk-SK", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const fmt2 = new Intl.NumberFormat("sk-SK", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 125000 → „1 250 €“, 125050 → „1 250,50 €“. */
export function formatMoney(cents: number): string {
  return (cents % 100 === 0 ? fmt0 : fmt2).format(cents / 100);
}

/** Skrátene do grafov: 1 250 000 → „12,5 tis. €“. */
export function formatMoneyShort(cents: number): string {
  const eur = cents / 100;
  if (Math.abs(eur) >= 10_000) return `${(eur / 1000).toLocaleString("sk-SK", { maximumFractionDigits: 1 })} tis. €`;
  return fmt0.format(eur);
}

/** „1 250,5“, „1250.50 €“ → 125050; prázdne → null; nezmysel → NaN. */
export function parseMoney(input: string): number | null {
  const s = input.replace(/[\s €]/g, "").replace(",", ".");
  if (!s) return null;
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return NaN;
  return Math.round(Number(s) * 100);
}

/** Do inputu: 125050 → „1250,50“, 125000 → „1250“. */
export function moneyInput(cents: number | null): string {
  if (cents === null) return "";
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace(".", ",");
}

/** Cena položky — skutočná, ak je známa, inak plán. */
export function itemCost(item: { planned: number; actual: number | null }): number {
  return item.actual ?? item.planned;
}

export const MAX_MONEY = 100_000_000_00; // 100 mil. €

export type BudgetTemplateItem = {
  title: string;
  category: CategoryKey;
  /** Podiel z celkového rozpočtu v %. */
  pct: number;
  /** Názov úlohy z odporúčaného plánu checklistu, na ktorú sa položka naviaže. */
  task?: string;
};

/** Bežné rozdelenie svadobného rozpočtu (spolu 100 %). */
export const BUDGET_TEMPLATE: BudgetTemplateItem[] = [
  { title: "Prenájom miesta hostiny", category: "venue", pct: 10, task: "Rezervovať miesto hostiny" },
  { title: "Obrad", category: "venue", pct: 2, task: "Rezervovať miesto obradu" },
  { title: "Catering a nápoje", category: "food", pct: 25, task: "Dohodnúť catering a menu" },
  { title: "Svadobná torta", category: "food", pct: 3, task: "Objednať svadobnú tortu" },
  { title: "Výslužka a koláče", category: "food", pct: 2, task: "Objednať výslužku a koláče" },
  { title: "Svadobné šaty", category: "attire", pct: 6, task: "Vybrať svadobné šaty" },
  { title: "Oblek ženícha", category: "attire", pct: 2, task: "Vybrať oblek pre ženícha" },
  { title: "Obrúčky", category: "attire", pct: 4, task: "Kúpiť obrúčky" },
  { title: "Účes a líčenie", category: "attire", pct: 1.5, task: "Skúška účesu a líčenia" },
  { title: "Fotograf", category: "photo", pct: 8, task: "Rezervovať fotografa" },
  { title: "Kameraman", category: "photo", pct: 6, task: "Rezervovať kameramana" },
  { title: "DJ / kapela", category: "music", pct: 6, task: "Rezervovať DJ-a alebo kapelu" },
  { title: "Kvety a výzdoba", category: "decor", pct: 6, task: "Vybrať floristu a výzdobu" },
  { title: "Pozvánky a tlačoviny", category: "guests", pct: 1.5, task: "Rozoslať pozvánky" },
  { title: "Doprava a svadobné auto", category: "other", pct: 2, task: "Objednať svadobné auto / dopravu hostí" },
  { title: "Darčeky pre rodičov a svedkov", category: "other", pct: 1, task: "Kúpiť darčeky pre rodičov a svedkov" },
  { title: "Svadobná cesta", category: "travel", pct: 8, task: "Naplánovať svadobnú cestu" },
  { title: "Poplatky na matrike", category: "paper", pct: 0.5, task: "Vybaviť doklady na matrike" },
  { title: "Rezerva na nečakané výdavky", category: "other", pct: 5.5 },
];

export const PAYMENT_KIND_LABELS = { deposit: "Záloha", payment: "Splátka", final: "Doplatok" } as const;

export type PaymentStatus = { tone: "none" | "waiting" | "partial" | "paid"; text: string };

/** Stav platby položky v ľudskej reči (štítok v riadku rozpočtu). */
export function paymentStatus(item: { planned: number; actual: number | null; paid: number; deposit: number | null }): PaymentStatus {
  const cost = itemCost(item);
  const rest = Math.max(0, cost - item.paid);
  if (cost > 0 && item.paid >= cost) return { tone: "paid", text: "Zaplatené celé" };
  if (item.deposit && item.paid < item.deposit) {
    return item.paid > 0
      ? { tone: "waiting", text: `Záloha zaplatená čiastočne · chýba ${formatMoney(item.deposit - item.paid)}` }
      : { tone: "waiting", text: `Záloha ${formatMoney(item.deposit)} čaká na zaplatenie` };
  }
  if (item.paid > 0) {
    return { tone: "partial", text: `${item.deposit ? "Záloha zaplatená" : `Zaplatené ${formatMoney(item.paid)}`} · doplatiť ${formatMoney(rest)}` };
  }
  return { tone: "none", text: "" };
}
