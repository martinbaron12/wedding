import type { MouseEvent } from "react";

/**
 * Klik na „pozadie" bloku (karta pozvánky, riadok hosťa) → otvoriť detail.
 * Ignoruje kliky na ovládacie prvky vnútri, kliky z portálov (modaly sú
 * v React strome vnútri, ale v DOM mimo) a označovanie textu.
 */
export function isPlainClick(e: MouseEvent<HTMLElement>): boolean {
  const target = e.target as HTMLElement;
  if (!e.currentTarget.contains(target)) return false;
  if (target.closest("button, a, input, textarea, select, label, summary, [role=dialog]")) return false;
  if (window.getSelection()?.toString()) return false;
  return true;
}
