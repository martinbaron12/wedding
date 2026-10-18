"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { endOtherSessions, getCurrentUser, requireAdmin } from "@/app/lib/auth";
import { hashPassword, passwordProblem, verifyPassword } from "@/app/lib/password";
import { db } from "@/db";
import { sessions, users, weddings } from "@/db/schema";

/**
 * Zmena vlastného hesla (/nastavenia). Ostatné prihlásenia tohto účtu
 * (iné zariadenia, iné svadby) sa zrušia — aktuálne ostane.
 */
export async function changePassword(current: string, next: string): Promise<void> {
  await requireAdmin();
  const user = await getCurrentUser();
  if (!user) throw new Error("Nie si prihlásený.");
  if (!(await verifyPassword(current, user.passwordHash))) {
    throw new Error("Súčasné heslo nesedí.");
  }
  const problem = passwordProblem(next);
  if (problem) throw new Error(problem);

  await db.update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, user.id));
  await endOtherSessions(user.id);
}

/**
 * Nastaví DJ heslo svadby, alebo ho zmaže (`null` = DJ prístup vypnutý).
 * Existujúce DJ prihlásenia sa vždy zrušia.
 */
export async function setDjPassword(password: string | null): Promise<void> {
  const weddingId = await requireAdmin();
  let hash: string | null = null;
  if (password !== null) {
    const problem = passwordProblem(password);
    if (problem) throw new Error(problem);
    hash = await hashPassword(password);
  }
  await db.update(weddings).set({ djPasswordHash: hash }).where(eq(weddings.id, weddingId));
  await db.delete(sessions).where(and(eq(sessions.weddingId, weddingId), isNull(sessions.userId)));
  revalidatePath("/nastavenia");
}
