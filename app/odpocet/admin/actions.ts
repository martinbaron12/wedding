"use server";

import { randomBytes } from "node:crypto";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { requirePlatformAdmin } from "@/app/lib/auth";
import { isBadge, type CatalogEntry } from "@/app/odpocet/lib/catalog";
import { KINDS, sanitizeStyle, templateById, TEMPLATES, type Kind, type Template } from "@/app/odpocet/lib/designs";
import { getCustomTemplates, getTemplateCatalog } from "@/app/odpocet/lib/template-settings";
import { db } from "@/db";
import { countdownCustomTemplates, countdownTemplateSettings } from "@/db/schema";

import { proposeTemplateFromImage, type Proposal } from "./ai";

function revalidateTemplates() {
  revalidatePath("/odpocet/admin");
  revalidatePath("/save-the-date/admin");
  revalidatePath("/odpocet");
  revalidatePath("/save-the-date");
}

type Input = { id: string; hidden: boolean; badge: string }[];

/** Uloží viditeľnosť, poradie (= poradie v zozname) a odznaky šablón. */
export async function saveTemplateSettingsAction(list: Input): Promise<{ ok: true } | { ok: false; error: string }> {
  await requirePlatformAdmin();
  await getCustomTemplates(); // templateById musí poznať aj vlastné šablóny
  if (!Array.isArray(list) || list.length > 1000) return { ok: false, error: "Neplatné dáta." };
  const seen = new Set<string>();
  const rows = [];
  for (const [i, e] of list.entries()) {
    if (!e || typeof e.id !== "string" || !templateById(e.id) || seen.has(e.id)) return { ok: false, error: "Neplatná šablóna." };
    if (typeof e.hidden !== "boolean" || !isBadge(e.badge)) return { ok: false, error: "Neplatné dáta." };
    seen.add(e.id);
    rows.push({ templateId: e.id, position: i, hidden: e.hidden, badge: e.badge, updatedAt: new Date() });
  }
  if (rows.length) {
    await db
      .insert(countdownTemplateSettings)
      .values(rows)
      .onConflictDoUpdate({
        target: countdownTemplateSettings.templateId,
        set: {
          position: sql`excluded.position`,
          hidden: sql`excluded.hidden`,
          badge: sql`excluded.badge`,
          updatedAt: sql`excluded.updated_at`,
        },
      });
  }
  revalidateTemplates();
  return { ok: true };
}

/** Zmaže všetky nastavenia — poradie, odznaky a viditeľnosť podľa kódu. */
export async function resetTemplateSettingsAction(): Promise<{ ok: true; catalog: CatalogEntry[] }> {
  await requirePlatformAdmin();
  await db.delete(countdownTemplateSettings);
  revalidateTemplates();
  return { ok: true, catalog: await getTemplateCatalog() };
}

const MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

/** AI návrh šablóny z obrázka predlohy (nič neukladá). */
export async function proposeTemplateAction(
  imageBase64: string,
  mediaType: string,
  hint: string,
): Promise<{ ok: true; proposal: Proposal } | { ok: false; error: string }> {
  await requirePlatformAdmin();
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: "Chýba ANTHROPIC_API_KEY v env premenných." };
  if (typeof imageBase64 !== "string" || !imageBase64 || imageBase64.length > 1_400_000) return { ok: false, error: "Obrázok je príliš veľký." };
  const type = MEDIA_TYPES.find((t) => t === mediaType);
  if (!type) return { ok: false, error: "Podporované sú JPEG, PNG a WebP." };
  try {
    const proposal = await proposeTemplateFromImage(imageBase64, type, String(hint ?? "").slice(0, 500));
    return { ok: true, proposal };
  } catch (err) {
    console.error("[odpocet/admin] AI návrh zlyhal", err);
    return { ok: false, error: err instanceof Error ? err.message : "AI návrh zlyhal." };
  }
}

/** Vytvorí alebo upraví vlastnú šablónu. Nová ide na koniec zoznamu, viditeľná. */
export async function saveCustomTemplateAction(input: {
  id?: string;
  name: string;
  kind: string;
  style: unknown;
}): Promise<{ ok: true; template: Template } | { ok: false; error: string }> {
  await requirePlatformAdmin();
  const name = String(input?.name ?? "").trim().slice(0, 80);
  if (!name) return { ok: false, error: "Zadaj názov šablóny." };
  const kind: Kind = (KINDS as readonly string[]).includes(input.kind) ? (input.kind as Kind) : "countdown";
  const style = sanitizeStyle(input.style);

  if (input.id) {
    const [row] = await db
      .update(countdownCustomTemplates)
      .set({ name, kind, style, updatedAt: new Date() })
      .where(eq(countdownCustomTemplates.id, input.id))
      .returning({ id: countdownCustomTemplates.id });
    if (!row) return { ok: false, error: "Šablóna neexistuje." };
    revalidateTemplates();
    return { ok: true, template: { id: row.id, name, kind, style } };
  }

  let id = "";
  do id = `c-${randomBytes(4).toString("hex")}`;
  while (TEMPLATES.some((t) => t.id === id));
  await db.insert(countdownCustomTemplates).values({ id, name, kind, style });
  revalidateTemplates();
  return { ok: true, template: { id, name, kind, style } };
}

/** Zmaže vlastnú šablónu. Odpočty, ktoré ju používajú, si štýl nesú so sebou. */
export async function deleteCustomTemplateAction(id: string): Promise<{ ok: true }> {
  await requirePlatformAdmin();
  await db.delete(countdownCustomTemplates).where(eq(countdownCustomTemplates.id, String(id)));
  await db.delete(countdownTemplateSettings).where(eq(countdownTemplateSettings.templateId, String(id)));
  revalidateTemplates();
  return { ok: true };
}
