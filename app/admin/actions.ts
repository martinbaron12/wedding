"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { requirePlatformAdmin } from "@/app/lib/auth";
import { db } from "@/db";
import { countdowns } from "@/db/schema";

/** Skryje odkaz z metrík (napr. vlastný test) alebo ho do nich vráti. */
export async function setCountdownInternalAction(slug: string, internal: boolean): Promise<void> {
  await requirePlatformAdmin();
  if (!/^[a-z0-9-]{1,63}$/.test(slug)) return;
  await db.update(countdowns).set({ internal }).where(eq(countdowns.slug, slug));
  revalidatePath("/admin");
}
