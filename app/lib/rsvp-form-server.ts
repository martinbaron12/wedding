import { eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";

import { db } from "@/db";
import { rsvpForm } from "@/db/schema";

import { defaultForm, sanitizeForm, type RsvpFormContent } from "./rsvp-form";

export const RSVP_FORM_TAG = "rsvp-form";

/** Uložené nastavenie z DB (cachované, invaliduje sa v app/actions/rsvp-form.ts). */
const getSavedForm = unstable_cache(
  async (): Promise<unknown> => {
    const [row] = await db.select().from(rsvpForm).where(eq(rsvpForm.id, 1));
    return row?.content ?? null;
  },
  [RSVP_FORM_TAG],
  { tags: [RSVP_FORM_TAG] },
);

/** Nastavenie formulára; bez uloženého (alebo pri chybe DB) pôvodný formulár. */
export async function getRsvpForm(): Promise<RsvpFormContent> {
  try {
    return sanitizeForm(await getSavedForm()) ?? defaultForm();
  } catch (err) {
    console.error("Načítanie formulára zlyhalo", err);
    return defaultForm();
  }
}
