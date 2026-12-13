"use server";

import { and, asc, count, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/app/lib/auth";
import { BUDGET_TEMPLATE, MAX_MONEY } from "@/app/lib/budget";
import { assertCategory, loadCategories } from "@/app/lib/categories-server";
import { isIsoDate, templateCategory, type CategoryKey } from "@/app/lib/checklist";
import { db } from "@/db";
import { budgetItems, checklistTasks, weddings, type BudgetItem, type BudgetPayment } from "@/db/schema";

/** Rozpočet svadby (/rozpocet) — iba admin. Sumy v centoch. */

const MAX_ITEMS = 300;

export type BudgetItemInput = {
  title: string;
  category: CategoryKey;
  planned?: number;
  taskId?: number | null;
  actual?: number | null;
  deposit?: number | null;
  vendor?: string;
  notes?: string;
  dueDate?: string | null;
  /** Platba, ktorá už prebehla (napr. záloha). */
  payment?: { amount: number; kind: BudgetPayment["kind"]; date: string } | null;
};

export type BudgetPatch = Partial<{
  title: string;
  category: CategoryKey;
  planned: number;
  actual: number | null;
  deposit: number | null;
  vendor: string;
  notes: string;
  dueDate: string | null;
  taskId: number | null;
}>;

function cleanTitle(v: unknown): string {
  const s = String(v ?? "").trim().replace(/\s+/g, " ").slice(0, 200);
  if (!s) throw new Error("Zadaj názov položky.");
  return s;
}

function cleanMoney(v: unknown): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > MAX_MONEY) throw new Error("Neplatná suma.");
  return n;
}

function cleanDate(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (!isIsoDate(v)) throw new Error("Neplatný dátum.");
  return v;
}

/** Úloha musí patriť tej istej svadbe. */
async function cleanTaskId(weddingId: number, v: unknown): Promise<number | null> {
  if (v === null || v === undefined) return null;
  const id = Number(v);
  if (!Number.isInteger(id)) throw new Error("Neplatná úloha.");
  const [row] = await db
    .select({ id: checklistTasks.id })
    .from(checklistTasks)
    .where(and(eq(checklistTasks.weddingId, weddingId), eq(checklistTasks.id, id)));
  if (!row) throw new Error("Úloha neexistuje.");
  return id;
}

function revalidate() {
  revalidatePath("/rozpocet");
  revalidatePath("/checklist");
}

async function loadBudget(weddingId: number): Promise<BudgetItem[]> {
  return db
    .select()
    .from(budgetItems)
    .where(eq(budgetItems.weddingId, weddingId))
    .orderBy(asc(budgetItems.orderIndex), asc(budgetItems.id));
}

/** Pre admin stránku — svadbu určí host, nie parameter. */
export async function getBudget(): Promise<BudgetItem[]> {
  return loadBudget(await requireAdmin());
}

export async function createBudgetItem(input: BudgetItemInput): Promise<BudgetItem> {
  const weddingId = await requireAdmin();
  const category = await assertCategory(weddingId, input.category);

  const [{ n, maxOrder }] = await db
    .select({ n: count(), maxOrder: sql<number>`COALESCE(MAX(${budgetItems.orderIndex}), -1)` })
    .from(budgetItems)
    .where(eq(budgetItems.weddingId, weddingId));
  if (n >= MAX_ITEMS) throw new Error(`Najviac ${MAX_ITEMS} položiek.`);
  const payments = input.payment ? [cleanPayment(input.payment)] : [];

  const [row] = await db
    .insert(budgetItems)
    .values({
      weddingId,
      title: cleanTitle(input.title),
      category,
      planned: cleanMoney(input.planned ?? 0),
      taskId: await cleanTaskId(weddingId, input.taskId),
      actual: input.actual === null || input.actual === undefined ? null : cleanMoney(input.actual),
      deposit: !input.deposit ? null : cleanMoney(input.deposit),
      vendor: String(input.vendor ?? "").trim().slice(0, 120),
      notes: String(input.notes ?? "").slice(0, 4000),
      dueDate: cleanDate(input.dueDate),
      payments,
      paid: payments.reduce((a, p) => a + p.amount, 0),
      orderIndex: Number(maxOrder) + 1,
    })
    .returning();
  revalidate();
  return row;
}

export async function updateBudgetItem(id: number, patch: BudgetPatch): Promise<BudgetItem> {
  const weddingId = await requireAdmin();
  const set: Partial<typeof budgetItems.$inferInsert> = {};

  if (patch.title !== undefined) set.title = cleanTitle(patch.title);
  if (patch.category !== undefined) {
    set.category = await assertCategory(weddingId, patch.category);
  }
  if (patch.planned !== undefined) set.planned = cleanMoney(patch.planned);
  if (patch.actual !== undefined) set.actual = patch.actual === null ? null : cleanMoney(patch.actual);
  if (patch.deposit !== undefined) set.deposit = patch.deposit === null || patch.deposit === 0 ? null : cleanMoney(patch.deposit);
  if (patch.vendor !== undefined) set.vendor = String(patch.vendor ?? "").trim().slice(0, 120);
  if (patch.notes !== undefined) set.notes = String(patch.notes ?? "").slice(0, 4000);
  if (patch.dueDate !== undefined) set.dueDate = cleanDate(patch.dueDate);
  if (patch.taskId !== undefined) set.taskId = await cleanTaskId(weddingId, patch.taskId);

  const [row] = await db
    .update(budgetItems)
    .set(set)
    .where(and(eq(budgetItems.weddingId, weddingId), eq(budgetItems.id, id)))
    .returning();
  if (!row) throw new Error("Položka neexistuje.");
  revalidate();
  return row;
}

const MAX_PAYMENTS = 50;
const PAYMENT_KINDS: BudgetPayment["kind"][] = ["deposit", "payment", "final"];

/** Uloží nový zoznam platieb a prepočíta `paid`. */
async function savePayments(weddingId: number, id: number, payments: BudgetPayment[]): Promise<BudgetItem> {
  const [row] = await db
    .update(budgetItems)
    .set({ payments, paid: payments.reduce((a, p) => a + p.amount, 0) })
    .where(and(eq(budgetItems.weddingId, weddingId), eq(budgetItems.id, id)))
    .returning();
  if (!row) throw new Error("Položka neexistuje.");
  revalidate();
  return row;
}

async function loadItem(weddingId: number, id: number): Promise<BudgetItem> {
  const [row] = await db.select().from(budgetItems).where(and(eq(budgetItems.weddingId, weddingId), eq(budgetItems.id, id)));
  if (!row) throw new Error("Položka neexistuje.");
  return row;
}

function cleanPayment(input: { amount: number; kind: BudgetPayment["kind"]; date: string }): BudgetPayment {
  const amount = cleanMoney(input?.amount);
  if (amount === 0) throw new Error("Zadaj sumu platby.");
  if (!PAYMENT_KINDS.includes(input.kind)) throw new Error("Neznámy druh platby.");
  const date = cleanDate(input.date);
  if (!date) throw new Error("Zadaj dátum platby.");
  return { id: crypto.randomUUID(), amount, kind: input.kind, date };
}

/** Pridá platbu (zálohu, splátku alebo doplatok). Vráti upravenú položku. */
export async function addPayment(id: number, input: { amount: number; kind: BudgetPayment["kind"]; date: string }): Promise<BudgetItem> {
  const weddingId = await requireAdmin();
  const payment = cleanPayment(input);
  const item = await loadItem(weddingId, id);
  if (item.payments.length >= MAX_PAYMENTS) throw new Error(`Najviac ${MAX_PAYMENTS} platieb.`);
  return savePayments(weddingId, id, [...item.payments, payment]);
}

export async function removePayment(id: number, paymentId: string): Promise<BudgetItem> {
  const weddingId = await requireAdmin();
  const item = await loadItem(weddingId, id);
  return savePayments(
    weddingId,
    id,
    item.payments.filter((p) => p.id !== paymentId),
  );
}

export async function deleteBudgetItem(id: number): Promise<void> {
  const weddingId = await requireAdmin();
  await db.delete(budgetItems).where(and(eq(budgetItems.weddingId, weddingId), eq(budgetItems.id, id)));
  revalidate();
}

export async function setBudgetTotal(total: number | null): Promise<number | null> {
  const weddingId = await requireAdmin();
  const value = total === null ? null : cleanMoney(total);
  await db.update(weddings).set({ budgetTotal: value }).where(eq(weddings.id, weddingId));
  revalidate();
  return value;
}

/**
 * Odporúčané rozdelenie rozpočtu: nastaví celkovú sumu (ak je zadaná),
 * doplní chýbajúce položky so sumou podľa podielu a naviaže ich na
 * zodpovedajúce úlohy z checklistu (podľa názvu). Vráti všetky položky.
 */
export async function addBudgetTemplate(total: number | null): Promise<BudgetItem[]> {
  const weddingId = await requireAdmin();
  const budget = total === null ? null : cleanMoney(total);
  if (budget !== null) await db.update(weddings).set({ budgetTotal: budget }).where(eq(weddings.id, weddingId));

  const [existing, tasks] = await Promise.all([
    loadBudget(weddingId),
    db.select({ id: checklistTasks.id, title: checklistTasks.title }).from(checklistTasks).where(eq(checklistTasks.weddingId, weddingId)),
  ]);
  const have = new Set(existing.map((i) => i.title.toLowerCase()));
  const taskByTitle = new Map(tasks.map((t) => [t.title.toLowerCase(), t.id]));
  const missing = BUDGET_TEMPLATE.filter((t) => !have.has(t.title.toLowerCase()));
  if (existing.length + missing.length > MAX_ITEMS) throw new Error(`Najviac ${MAX_ITEMS} položiek.`);

  if (missing.length) {
    const categories = await loadCategories(weddingId);
    const start = existing.reduce((m, i) => Math.max(m, i.orderIndex), -1) + 1;
    await db.insert(budgetItems).values(
      missing.map((t, i) => ({
        weddingId,
        title: t.title,
        category: templateCategory(categories, t.category),
        // Zaokrúhlené na celé eurá.
        planned: budget ? Math.round((budget * t.pct) / 100 / 100) * 100 : 0,
        taskId: t.task ? (taskByTitle.get(t.task.toLowerCase()) ?? null) : null,
        orderIndex: start + i,
      })),
    );
  }
  revalidate();
  return loadBudget(weddingId);
}

/**
 * Zruší odporúčané rozdelenie — zmaže položky s názvom z odporúčania,
 * ktoré ešte nemajú žiadnu platbu (zaplatené ostanú). Vráti zvyšné položky.
 */
export async function removeBudgetTemplate(): Promise<BudgetItem[]> {
  const weddingId = await requireAdmin();
  const titles = new Set(BUDGET_TEMPLATE.map((t) => t.title.toLowerCase()));
  const ids = (await loadBudget(weddingId)).filter((i) => titles.has(i.title.toLowerCase()) && i.paid === 0).map((i) => i.id);
  if (ids.length) await db.delete(budgetItems).where(and(eq(budgetItems.weddingId, weddingId), inArray(budgetItems.id, ids)));
  revalidate();
  return loadBudget(weddingId);
}
