import { db } from "@/db";
import { countdownCustomTemplates, countdownTemplateSettings } from "@/db/schema";

import { buildCatalog, type CatalogEntry } from "./catalog";
import { KINDS, registerTemplates, sanitizeStyle, type Kind, type Template } from "./designs";

/** Vlastné šablóny z DB (zároveň ich zaregistruje pre `templateById` na serveri). */
export async function getCustomTemplates(): Promise<Template[]> {
  const rows = await db.select().from(countdownCustomTemplates).orderBy(countdownCustomTemplates.createdAt);
  const list = rows.map(
    (r): Template => ({
      id: r.id,
      name: r.name,
      kind: (KINDS as readonly string[]).includes(r.kind) ? (r.kind as Kind) : "countdown",
      style: sanitizeStyle(r.style),
    }),
  );
  registerTemplates(list, true);
  return list;
}

/** Celý katalóg šablón (aj skryté) podľa nastavení z adminu. */
export async function getTemplateCatalog(): Promise<CatalogEntry[]> {
  const [rows, customs] = await Promise.all([db.select().from(countdownTemplateSettings), getCustomTemplates()]);
  return buildCatalog(rows, customs);
}

/** Šablóny, ktoré vidia návštevníci editora, v poradí z adminu. */
export async function getVisibleTemplates(): Promise<CatalogEntry[]> {
  return (await getTemplateCatalog()).filter((e) => !e.hidden);
}
