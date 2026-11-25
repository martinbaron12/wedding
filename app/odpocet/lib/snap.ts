/**
 * Prichytávanie pri ťahaní vrstiev voľného plagátu. Všetko je v % plagátu.
 * Prichytí sa stred plagátu, okraje a stredy ostatných vrstiev a stred medzery
 * medzi susednou vrstvou (alebo okrajom plagátu) pred a za (rovnaké odstupy).
 */

export type Box = { l: number; r: number; t: number; b: number };

/** Čiara zarovnania cez celý plagát (`x` = zvislá čiara na x, `y` = vodorovná na y). */
export type GuideLine = { axis: "x" | "y"; pos: number; center?: boolean };
/** Rovnaké medzery: dva úseky na osi `axis`, kreslené v priečnej polohe `at`. */
export type GuideGap = { axis: "x" | "y"; at: number; segs: [number, number][] };
export type Guides = { lines: GuideLine[]; gaps: GuideGap[] };

export const NO_GUIDES: Guides = { lines: [], gaps: [] };

type AxisResult = { c: number; line?: GuideLine; gap?: Omit<GuideGap, "at"> };

function snapAxis(axis: "x" | "y", c: number, half: number, cross: [number, number], others: Box[], threshold: number): AxisResult {
  const lo = (b: Box) => (axis === "x" ? b.l : b.t);
  const hi = (b: Box) => (axis === "x" ? b.r : b.b);
  const crossLo = (b: Box) => (axis === "x" ? b.t : b.l);
  const crossHi = (b: Box) => (axis === "x" ? b.b : b.r);

  let best: { d: number; c: number; res: AxisResult } | null = null;
  const consider = (d: number, res: AxisResult, priority = 0) => {
    const score = Math.abs(d) - priority;
    if (Math.abs(d) <= threshold && (!best || score < best.d)) best = { d: score, c: c + d, res };
  };

  // Stred plagátu.
  consider(50 - c, { c: 50, line: { axis, pos: 50, center: true } }, 0.05);

  // Okraje a stredy ostatných vrstiev (k nim sa prichytí stred aj okraje ťahanej).
  for (const o of others) {
    const targets = [lo(o), (lo(o) + hi(o)) / 2, hi(o)];
    for (const tPos of targets) {
      for (const off of [0, -half, half]) {
        const d = tPos - (c + off);
        consider(d, { c: c + d, line: { axis, pos: tPos } }, off === 0 ? 0.02 : 0);
      }
    }
  }

  // Stred medzery medzi najbližšou vrstvou pred a za (iba tie, čo sa prekrývajú v priečnom smere).
  // Ak na niektorej strane vrstva nie je, berie sa okraj plagátu (0 alebo 100).
  const overlapping = others.filter((o) => crossLo(o) < cross[1] && crossHi(o) > cross[0]);
  const before = overlapping.filter((o) => hi(o) <= c - half + threshold).sort((a, b) => hi(b) - hi(a))[0];
  const after = overlapping.filter((o) => lo(o) >= c + half - threshold).sort((a, b) => lo(a) - lo(b))[0];
  if (before || after) {
    const from = before ? hi(before) : 0;
    const to = after ? lo(after) : 100;
    const mid = (from + to) / 2;
    if (to - from > half * 2) {
      consider(mid - c, { c: mid, gap: { axis, segs: [[from, mid - half], [mid + half, to]] } }, 0.03);
    }
  }

  if (!best) return { c };
  const found = best as { d: number; c: number; res: AxisResult };
  return { ...found.res, c: found.c };
}

/** Prichytí stred ťahanej vrstvy (`x`,`y`) s polovičnými rozmermi `hw`,`hh`. */
export function snapMove(x: number, y: number, hw: number, hh: number, others: Box[], threshold: number): { x: number; y: number; guides: Guides } {
  const sx = snapAxis("x", x, hw, [y - hh, y + hh], others, threshold);
  const sy = snapAxis("y", y, hh, [sx.c - hw, sx.c + hw], others, threshold);
  const lines = [sx.line, sy.line].filter((l): l is GuideLine => Boolean(l));
  const gaps: GuideGap[] = [];
  if (sx.gap) gaps.push({ ...sx.gap, at: sy.c });
  if (sy.gap) gaps.push({ ...sy.gap, at: sx.c });
  return { x: sx.c, y: sy.c, guides: { lines, gaps } };
}
