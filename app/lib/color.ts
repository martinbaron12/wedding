/**
 * Farby zadané rukou: HEX (`#5e88ba`, `#58b`, aj bez `#`) alebo RGB
 * (`rgb(94, 136, 186)`, `94, 136, 186`). Ukladáme vždy ako `#rrggbb`.
 */

/** Zadaný text → `#rrggbb`, alebo `null`, ak to nie je platná farba. */
export function parseColor(input: string): string | null {
  const s = input.trim().toLowerCase();

  const hex = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join("") : hex[1];
    return `#${h}`;
  }

  const rgb = s.match(/^(?:rgba?\s*\()?\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*\)?$/);
  if (rgb) {
    const parts = rgb.slice(1, 4).map(Number);
    if (parts.some((n) => n > 255)) return null;
    return `#${parts.map((n) => n.toString(16).padStart(2, "0")).join("")}`;
  }

  return null;
}

/** `#5e88ba` → `rgb(94, 136, 186)` */
export function hexToRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}
