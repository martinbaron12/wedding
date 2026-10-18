import { eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";

import { db } from "@/db";
import { rsvpForm } from "@/db/schema";

import { defaultForm, sanitizeForm, type RsvpFormContent } from "./rsvp-form";

/** Cache tag formulára jednej svadby. */
export const rsvpFormTag = (weddingId: number) => `rsvp-form:${weddingId}`;

/** Uložené nastavenie z DB (cachované, invaliduje sa v app/actions/rsvp-form.ts). */
function getSavedForm(weddingId: number): Promise<unknown> {
  return unstable_cache(
    async () => {
      const [row] = await db.select().from(rsvpForm).where(eq(rsvpForm.weddingId, weddingId));
      return row?.content ?? null;
    },
    ["rsvp-form", String(weddingId)],
    { tags: [rsvpFormTag(weddingId)] },
  )();
}

/** Nastavenie formulára; bez uloženého (alebo pri chybe DB) pôvodný formulár. */
export async function getRsvpForm(weddingId: number): Promise<RsvpFormContent> {
  try {
    return sanitizeForm(await getSavedForm(weddingId)) ?? defaultForm();
  } catch (err) {
    console.error("Načítanie formulára zlyhalo", err);
    return defaultForm();
  }
}
