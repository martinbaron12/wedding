import { TEMPLATES, type Template } from "./designs";

/**
 * Katalóg šablón = šablóny z kódu + vlastné šablóny z adminu + nastavenia
 * z /odpocet/admin (viditeľnosť, poradie, odznak). Bezpečné aj pre klienta.
 */

export const BADGES = ["", "new", "hot", "photo"] as const;
export type Badge = (typeof BADGES)[number];

export const BADGE_ICON: Record<Exclude<Badge, "">, string> = { new: "✨", hot: "🔥", photo: "📷" };

export function isBadge(v: unknown): v is Badge {
  return typeof v === "string" && (BADGES as readonly string[]).includes(v);
}

/** `custom` = celá šablóna, ak nie je v kóde (klient ju potrebuje na vykreslenie). */
export type CatalogEntry = { id: string; hidden: boolean; badge: Badge; custom?: Template };

type SettingRow = { templateId: string; position: number; hidden: boolean; badge: string };

const defaultBadge = (tag: string | undefined): Badge => (isBadge(tag) ? tag : "");

/**
 * Všetky šablóny v poradí z adminu. Šablóny bez nastavenia idú na koniec:
 * z kódu v poradí z kódu, vlastné za nimi (nová vlastná je teda posledná).
 */
export function buildCatalog(rows: SettingRow[], customs: Template[] = []): CatalogEntry[] {
  const byId = new Map(rows.map((r) => [r.templateId, r]));
  const all = [...TEMPLATES, ...customs];
  const baseIndex = new Map(all.map((t, i) => [t.id, i]));
  const customIds = new Set(customs.map((t) => t.id));
  return all
    .sort((a, b) => {
      const ra = byId.get(a.id);
      const rb = byId.get(b.id);
      if (ra && rb) return ra.position - rb.position;
      if (ra) return -1;
      if (rb) return 1;
      return baseIndex.get(a.id)! - baseIndex.get(b.id)!;
    })
    .map((t) => {
      const r = byId.get(t.id);
      return {
        id: t.id,
        hidden: r?.hidden ?? false,
        badge: r ? (isBadge(r.badge) ? r.badge : "") : defaultBadge(t.tag),
        ...(customIds.has(t.id) ? { custom: t } : {}),
      };
    });
}
