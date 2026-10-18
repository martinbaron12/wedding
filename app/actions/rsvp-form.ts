"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";

import { requireAdmin } from "@/app/lib/auth";
import { sanitizeForm, type RsvpFormContent } from "@/app/lib/rsvp-form";
import { rsvpFormTag } from "@/app/lib/rsvp-form-server";
import { db } from "@/db";
import { rsvpForm } from "@/db/schema";

function invalidateForm(weddingId: number) {
  updateTag(rsvpFormTag(weddingId));
  revalidatePath("/confirmation");
  revalidatePath("/editor/potvrdenie");
}

/** Uloží nastavenie formulára z /editor/potvrdenie. */
export async function saveRsvpForm(content: RsvpFormContent): Promise<void> {
  const weddingId = await requireAdmin();
  if (JSON.stringify(content).length > 200_000) throw new Error("Formulár je príliš veľký.");
  const clean = sanitizeForm(content);
  if (!clean) throw new Error("Neplatné nastavenie formulára.");

  await db
    .insert(rsvpForm)
    .values({ weddingId, content: clean, updatedAt: new Date() })
    .onConflictDoUpdate({ target: rsvpForm.weddingId, set: { content: clean, updatedAt: new Date() } });
  invalidateForm(weddingId);
}

/** Vráti formulár na pôvodné nastavenie. */
export async function resetRsvpForm(): Promise<void> {
  const weddingId = await requireAdmin();
  await db.delete(rsvpForm).where(eq(rsvpForm.weddingId, weddingId));
  invalidateForm(weddingId);
}
