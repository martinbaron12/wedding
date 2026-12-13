"use server";

import { and, asc, count, eq, inArray, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/app/lib/auth";
import {
  TEMPLATE_TASKS,
  isAssignee,
  isChecklistCategory,
  cleanPhases,
  isIsoDate,
  nearestPhase,
  phaseByKey,
  resolvePhases,
  templatePhase,
  type Phase,
  type AssigneeKey,
  type CategoryKey,
  type PhaseKey,
} from "@/app/lib/checklist";
import { BUDGET_TEMPLATE } from "@/app/lib/budget";
import { db } from "@/db";
import { budgetItems, checklistTasks, weddings, type ChecklistSubtask, type ChecklistTask } from "@/db/schema";

/** Úlohy svadobného checklistu (/checklist) — iba admin svadby. */

const MAX_TASKS = 400;
const MAX_SUBTASKS = 40;

export type TaskInput = {
  title: string;
  phase: PhaseKey;
  category: CategoryKey;
  assignee?: AssigneeKey;
  starred?: boolean;
  notes?: string;
  dueDate?: string | null;
};

export type TaskPatch = Partial<{
  title: string;
  notes: string;
  phase: PhaseKey;
  category: CategoryKey;
  assignee: AssigneeKey;
  starred: boolean;
  done: boolean;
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
  const phase = await assertPhase(weddingId, input.phase);
  if (!isChecklistCategory(input.category)) throw new Error("Neznáma kategória.");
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
      phase,
      category: input.category,
      assignee,
      starred: Boolean(input.starred),
      dueDate: cleanDate(input.dueDate),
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
  if (patch.phase !== undefined) set.phase = await assertPhase(weddingId, patch.phase);
  if (patch.category !== undefined) {
    if (!isChecklistCategory(patch.category)) throw new Error("Neznáma kategória.");
    set.category = patch.category;
  }
  if (patch.assignee !== undefined) {
    if (!isAssignee(patch.assignee)) throw new Error("Neznámy riešiteľ.");
    set.assignee = patch.assignee;
  }
  if (patch.starred !== undefined) set.starred = Boolean(patch.starred);
  if (patch.done !== undefined) {
    set.done = Boolean(patch.done);
    set.doneAt = patch.done ? new Date() : null;
  }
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
    const phases = await loadPhases(weddingId);
    const start = existing.reduce((m, t) => Math.max(m, t.orderIndex), -1) + 1;
    await db.insert(checklistTasks).values(
      missing.map((t, i) => ({
        weddingId,
        title: t.title,
        notes: t.notes ?? "",
        phase: templatePhase(phases, t.phase),
        category: t.category,
        assignee: t.assignee ?? "",
        starred: Boolean(t.starred),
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

/** Fázy svadby (vlastné alebo predvolené). */
async function loadPhases(weddingId: number): Promise<Phase[]> {
  const [row] = await db.select({ phases: weddings.checklistPhases }).from(weddings).where(eq(weddings.id, weddingId));
  return resolvePhases(row?.phases);
}

async function assertPhase(weddingId: number, key: unknown): Promise<PhaseKey> {
  if (typeof key !== "string" || !phaseByKey(await loadPhases(weddingId), key)) throw new Error("Neznáma fáza.");
  return key;
}

/**
 * Uloží fázy svadby (pridanie, premenovanie, termín, ikonka, zmazanie).
 * Úlohy zo zmazanej fázy sa presunú do fázy s najbližším termínom.
 */
export async function savePhases(input: Phase[]): Promise<{ phases: Phase[]; tasks: ChecklistTask[] }> {
  const weddingId = await requireAdmin();
  const phases = cleanPhases(input);
  const old = await loadPhases(weddingId);
  const tasks = await loadChecklist(weddingId);

  const keys = new Set(phases.map((p) => p.key));
  const moves = new Map<PhaseKey, PhaseKey>();
  for (const t of tasks) {
    if (keys.has(t.phase) || moves.has(t.phase)) continue;
    moves.set(t.phase, nearestPhase(phases, phaseByKey(old, t.phase)?.daysBefore ?? 0).key);
  }
  await db.update(weddings).set({ checklistPhases: phases }).where(eq(weddings.id, weddingId));
  await Promise.all(
    [...moves].map(([from, to]) =>
      db
        .update(checklistTasks)
        .set({ phase: to })
        .where(and(eq(checklistTasks.weddingId, weddingId), eq(checklistTasks.phase, from))),
    ),
  );
  revalidate();
  revalidatePath("/rozpocet");
  return { phases, tasks: moves.size ? await loadChecklist(weddingId) : tasks };
}
