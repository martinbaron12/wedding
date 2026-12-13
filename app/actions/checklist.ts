"use server";

import { and, asc, count, eq, inArray, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/app/lib/auth";
import {
  TEMPLATE_DAYS_BEFORE,
  TEMPLATE_TASKS,
  cleanLink,
  dayNumber,
  isAssignee,
  isIsoDate,
  isPriority,
  isoFromDayNumber,
  templateCategory,
  STATUSES,
  statusPatch,
  type TaskStatus,
  type AssigneeKey,
  type CategoryKey,
  type PriorityKey,
} from "@/app/lib/checklist";
import { BUDGET_TEMPLATE } from "@/app/lib/budget";
import { assertCategory, loadCategories } from "@/app/lib/categories-server";
import { db } from "@/db";
import { budgetItems, checklistTasks, weddings, type ChecklistSubtask, type ChecklistTask } from "@/db/schema";

/** Úlohy svadobného checklistu (/checklist) — iba admin svadby. */

const MAX_TASKS = 400;
const MAX_SUBTASKS = 40;

export type TaskInput = {
  title: string;
  category: CategoryKey;
  assignee?: AssigneeKey;
  priority?: PriorityKey;
  notes?: string;
  dueDate?: string | null;
  link?: string;
  inProgress?: boolean;
  /** Texty podúloh. */
  subtasks?: string[];
};

export type TaskPatch = Partial<{
  title: string;
  notes: string;
  category: CategoryKey;
  assignee: AssigneeKey;
  priority: PriorityKey;
  link: string;
  done: boolean;
  inProgress: boolean;
  dueDate: string | null;
  subtasks: ChecklistSubtask[];
}>;

function cleanTitle(v: unknown): string {
  const s = String(v ?? "").trim().replace(/\s+/g, " ").slice(0, 200);
  if (!s) throw new Error("Zadaj názov úlohy.");
  return s;
}

function cleanNotes(v: unknown): string {
  return String(v ?? "").slice(0, 4000);
}

function cleanDate(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (!isIsoDate(v)) throw new Error("Neplatný dátum.");
  return v;
}

function cleanSubtasks(v: unknown): ChecklistSubtask[] {
  if (!Array.isArray(v)) throw new Error("Neplatné podúlohy.");
  return v.slice(0, MAX_SUBTASKS).flatMap((s) => {
    const text = String(s?.text ?? "").trim().slice(0, 200);
    const id = String(s?.id ?? "").slice(0, 40);
    return text && id ? [{ id, text, done: Boolean(s.done) }] : [];
  });
}

function newSubtasks(texts: string[] = []): ChecklistSubtask[] {
  return texts.map((text) => ({ id: crypto.randomUUID(), text, done: false }));
}

function revalidate() {
  revalidatePath("/checklist");
}

async function loadChecklist(weddingId: number): Promise<ChecklistTask[]> {
  return db
    .select()
    .from(checklistTasks)
    .where(eq(checklistTasks.weddingId, weddingId))
    .orderBy(asc(checklistTasks.orderIndex), asc(checklistTasks.id));
}

/** Pre admin stránku — svadbu určí host, nie parameter. */
export async function getChecklist(): Promise<ChecklistTask[]> {
  return loadChecklist(await requireAdmin());
}

async function nextOrder(weddingId: number): Promise<{ n: number; next: number }> {
  const [{ n, maxOrder }] = await db
    .select({ n: count(), maxOrder: sql<number>`COALESCE(MAX(${checklistTasks.orderIndex}), -1)` })
    .from(checklistTasks)
    .where(eq(checklistTasks.weddingId, weddingId));
  return { n, next: Number(maxOrder) + 1 };
}

export async function createTask(input: TaskInput): Promise<ChecklistTask> {
  const weddingId = await requireAdmin();
  const priority = input.priority ?? "";
  if (!isPriority(priority)) throw new Error("Neznáma urgencia.");
  const category = await assertCategory(weddingId, input.category);
  const assignee = input.assignee ?? "";
  if (!isAssignee(assignee)) throw new Error("Neznámy riešiteľ.");

  const { n, next } = await nextOrder(weddingId);
  if (n >= MAX_TASKS) throw new Error(`Najviac ${MAX_TASKS} úloh.`);

  const [row] = await db
    .insert(checklistTasks)
    .values({
      weddingId,
      title: cleanTitle(input.title),
      notes: cleanNotes(input.notes),
      category,
      assignee,
      priority,
      link: cleanLink(input.link),
      dueDate: cleanDate(input.dueDate),
      inProgress: Boolean(input.inProgress),
      subtasks: newSubtasks(
        (Array.isArray(input.subtasks) ? input.subtasks : [])
          .map((t) => String(t ?? "").trim().slice(0, 200))
          .filter(Boolean)
          .slice(0, MAX_SUBTASKS),
      ),
      orderIndex: next,
    })
    .returning();
  revalidate();
  return row;
}

export async function updateTask(id: number, patch: TaskPatch): Promise<ChecklistTask> {
  const weddingId = await requireAdmin();
  const set: Partial<typeof checklistTasks.$inferInsert> = {};

  if (patch.title !== undefined) set.title = cleanTitle(patch.title);
  if (patch.notes !== undefined) set.notes = cleanNotes(patch.notes);
  if (patch.category !== undefined) {
    set.category = await assertCategory(weddingId, patch.category);
  }
  if (patch.assignee !== undefined) {
    if (!isAssignee(patch.assignee)) throw new Error("Neznámy riešiteľ.");
    set.assignee = patch.assignee;
  }
  if (patch.priority !== undefined) {
    if (!isPriority(patch.priority)) throw new Error("Neznáma urgencia.");
    set.priority = patch.priority;
  }
  if (patch.link !== undefined) set.link = cleanLink(patch.link);
  if (patch.done !== undefined) {
    set.done = Boolean(patch.done);
    set.doneAt = patch.done ? new Date() : null;
    // Hotová už nie je „v procese“; znovu otvorená sa vráti medzi nezačaté (ak nepovie inak).
    if (patch.inProgress === undefined) set.inProgress = false;
  }
  if (patch.inProgress !== undefined) set.inProgress = Boolean(patch.inProgress);
  if (patch.dueDate !== undefined) set.dueDate = cleanDate(patch.dueDate);
  if (patch.subtasks !== undefined) set.subtasks = cleanSubtasks(patch.subtasks);

  const [row] = await db
    .update(checklistTasks)
    .set(set)
    .where(and(eq(checklistTasks.weddingId, weddingId), eq(checklistTasks.id, id)))
    .returning();
  if (!row) throw new Error("Úloha neexistuje.");
  revalidate();
  return row;
}

export async function deleteTask(id: number): Promise<void> {
  const weddingId = await requireAdmin();
  await db.delete(checklistTasks).where(and(eq(checklistTasks.weddingId, weddingId), eq(checklistTasks.id, id)));
  revalidate();
}

/** Hromadná zmena stavu (nezačatá / v procese / hotová). */
export async function setTasksStatus(ids: number[], status: TaskStatus): Promise<ChecklistTask[]> {
  const weddingId = await requireAdmin();
  if (!STATUSES.some((s) => s.key === status)) throw new Error("Neznámy stav.");
  const clean = [...new Set((Array.isArray(ids) ? ids : []).map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, MAX_TASKS);
  if (!clean.length) return [];
  const { done, inProgress } = statusPatch(status);
  const rows = await db
    .update(checklistTasks)
    .set({ done, inProgress, doneAt: done ? new Date() : null })
    .where(and(eq(checklistTasks.weddingId, weddingId), inArray(checklistTasks.id, clean)))
    .returning();
  revalidate();
  return rows;
}

/** Hromadné zmazanie (iba úlohy tejto svadby; výdavky v rozpočte ostanú bez prepojenia). */
export async function deleteTasks(ids: number[]): Promise<number> {
  const weddingId = await requireAdmin();
  const clean = [...new Set((Array.isArray(ids) ? ids : []).map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, MAX_TASKS);
  if (!clean.length) return 0;
  const rows = await db
    .delete(checklistTasks)
    .where(and(eq(checklistTasks.weddingId, weddingId), inArray(checklistTasks.id, clean)))
    .returning({ id: checklistTasks.id });
  revalidate();
  revalidatePath("/rozpocet");
  return rows.length;
}

/**
 * Doplní odporúčaný plán — úlohy s rovnakým názvom, aké už svadba má,
 * preskočí, takže sa dá spustiť aj opakovane. Vráti celý checklist.
 */
export async function addTemplateTasks(): Promise<ChecklistTask[]> {
  const weddingId = await requireAdmin();
  const existing = await loadChecklist(weddingId);
  const titles = new Set(existing.map((t) => t.title.toLowerCase()));
  const missing = TEMPLATE_TASKS.filter((t) => !titles.has(t.title.toLowerCase()));
  if (existing.length + missing.length > MAX_TASKS) throw new Error(`Najviac ${MAX_TASKS} úloh.`);

  if (missing.length) {
    const [categories, [wedding]] = await Promise.all([
      loadCategories(weddingId),
      db.select({ date: weddings.weddingDate }).from(weddings).where(eq(weddings.id, weddingId)),
    ]);
    // Termín = dátum svadby mínus odporúčaný čas (bez dátumu svadby bez termínu).
    const dueOf = (key: string) => (wedding?.date ? isoFromDayNumber(dayNumber(wedding.date) - (TEMPLATE_DAYS_BEFORE[key] ?? 90)) : null);
    const start = existing.reduce((m, t) => Math.max(m, t.orderIndex), -1) + 1;
    await db.insert(checklistTasks).values(
      missing.map((t, i) => ({
        weddingId,
        title: t.title,
        notes: t.notes ?? "",
        dueDate: dueOf(t.phase),
        category: templateCategory(categories, t.category),
        assignee: t.assignee ?? "",
        priority: t.starred ? ("high" as const) : ("" as const),
        subtasks: newSubtasks(t.subtasks),
        orderIndex: start + i,
      })),
    );
  }
  const all = await loadChecklist(weddingId);
  await linkBudgetToTasks(weddingId, all);
  revalidate();
  return all;
}

/**
 * Zruší odporúčaný plán — zmaže úlohy, ktorých názov je z odporúčaného
 * plánu (aj hotové). Vlastné úlohy ostanú, naviazané položky rozpočtu
 * ostanú bez úlohy. Vráti zvyšný checklist.
 */
export async function removeTemplateTasks(): Promise<ChecklistTask[]> {
  const weddingId = await requireAdmin();
  const titles = new Set(TEMPLATE_TASKS.map((t) => t.title.toLowerCase()));
  const ids = (await loadChecklist(weddingId)).filter((t) => titles.has(t.title.toLowerCase())).map((t) => t.id);
  if (ids.length) await db.delete(checklistTasks).where(and(eq(checklistTasks.weddingId, weddingId), inArray(checklistTasks.id, ids)));
  revalidate();
  revalidatePath("/rozpocet");
  return loadChecklist(weddingId);
}

/**
 * Položky rozpočtu z odporúčaného rozdelenia, ktoré ešte nemajú úlohu
 * (rozpočet vznikol skôr ako checklist), naviaže na úlohy podľa názvu.
 */
async function linkBudgetToTasks(weddingId: number, tasks: ChecklistTask[]): Promise<void> {
  const taskByTitle = new Map(tasks.map((t) => [t.title.toLowerCase(), t.id]));
  const items = await db
    .select({ id: budgetItems.id, title: budgetItems.title })
    .from(budgetItems)
    .where(and(eq(budgetItems.weddingId, weddingId), isNull(budgetItems.taskId)));
  const updates = items.flatMap((item) => {
    const tpl = BUDGET_TEMPLATE.find((b) => b.title.toLowerCase() === item.title.toLowerCase());
    const taskId = tpl?.task ? taskByTitle.get(tpl.task.toLowerCase()) : undefined;
    return taskId ? [db.update(budgetItems).set({ taskId }).where(eq(budgetItems.id, item.id))] : [];
  });
  await Promise.all(updates);
}

export async function setWeddingDate(date: string | null): Promise<string | null> {
  const weddingId = await requireAdmin();
  const value = cleanDate(date);
  await db.update(weddings).set({ weddingDate: value }).where(eq(weddings.id, weddingId));
  revalidate();
  return value;
}
