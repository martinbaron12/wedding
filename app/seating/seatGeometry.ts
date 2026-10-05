import type { SeatingTable } from "@/db/schema";

/**
 * Pozícia jedného miesta pri stole v normalizovanom priestore
 * `[0..1] × [0..1]` v rámci kontajneru vizualizácie. UI komponent si ju
 * iba vynásobí veľkosťou kontajneru a vycentruje chip (translate -50%).
 *
 * Konvencie:
 *  - circle    – miesto 0 je hore (12 h), ďalej po smere hodinových
 *                ručičiek. Vhodné pre „zoznam zprava doľava" aj
 *                „horný stôl ako prvý".
 *  - rectangle – obvod stola po smere hodinových ručičiek, štart v
 *                ľavom hornom rohu:
 *                  top (ľavá→pravá)      → indexy 0 .. L-1
 *                  right (hore→dole)     → indexy L .. L+S-1
 *                  bottom (pravá→ľavá)   → indexy L+S .. 2L+S-1
 *                  left (dole→hore)      → indexy 2L+S .. 2(L+S)-1
 *
 * `side` sa hodí pre vizuálne natočenie chipu / tooltipy.
 */
export type SeatPos = {
  index: number;
  /** 0..1, 0 = ľavý okraj kontajnera, 1 = pravý */
  x: number;
  /** 0..1, 0 = horný okraj, 1 = spodný */
  y: number;
  side: "top" | "right" | "bottom" | "left" | "around";
};

/** Normalizované súradnice stola (vnútro, kde kreslíme shape). */
export type TableBounds = {
  shape: "circle" | "rectangle";
  /** Pre circle: stred a polomer. Pre rectangle: hranice obdĺžnika. */
  cx?: number;
  cy?: number;
  r?: number;
  left?: number;
  right?: number;
  top?: number;
  bottom?: number;
};

/**
 * Umiestnenie stolového obrysu v kontajneri. Stôl kreslíme menší, aby
 * medzi ním a menovkami hostí vznikol väčší „air gap" — mená sú tak
 * čitateľnejšie a dajú sa chipy spraviť väčšie.
 */
export function getTableBounds(table: SeatingTable): TableBounds {
  if (table.shape === "rectangle") {
    return {
      shape: "rectangle",
      left: 0.3,
      right: 0.7,
      top: 0.4,
      bottom: 0.6,
    };
  }
  return { shape: "circle", cx: 0.5, cy: 0.5, r: 0.2 };
}

/**
 * Pozície miest sú zámerne hard-coded (nie odvodené z `getTableBounds`),
 * aby sme vedeli nezávisle ladiť „ako veľký stôl" vs. „ako ďaleko sedia
 * hostia" bez toho, aby jedna zmena rozhádzala druhú.
 */
const SEAT_CIRCLE_RADIUS = 0.42;
const SEAT_RECT_TOP_Y = 0.18;
const SEAT_RECT_BOTTOM_Y = 0.82;
const SEAT_RECT_LEFT_X = 0.08;
const SEAT_RECT_RIGHT_X = 0.92;
/** Vnútorný „pruh" na dlhej / krátkej strane, v ktorom distribuujeme
 *  miesta. Dlhá strana ide takmer po celej šírke (chipy na krátkych
 *  stranách sú v strede výšky, takže sa s rohmi nebijú). Krátka strana
 *  obsadzuje väčšinu výšky — chipy na dlhých stranách sú pri hornom a
 *  dolnom okraji (y ≈ 0.18 / 0.82), takže vertikálne nekolidujú. */
const SEAT_RECT_LONG_LEFT = 0.08;
const SEAT_RECT_LONG_RIGHT = 0.92;
const SEAT_RECT_SHORT_TOP = 0.28;
const SEAT_RECT_SHORT_BOTTOM = 0.72;
/**
 * Rozmery „slotu" pre jeden chip (šírka × výška v px), vrátane
 * minimálnej medzery medzi dvoma susednými chipmi. Z nich odvodíme
 * minimálnu šírku / výšku vizualizácie tak, aby sa chipy nikdy nekryli.
 *
 * Hodnoty berú do úvahy aj neviditeľný hit-area padding na SeatSlot
 * (p-2 = 8 px každá strana) — slot pre jedno miesto má efektívne
 * ~96 × 40 px, takže susedné hit-boxy sa vďaka týmto rozteciam
 * neprekrývajú (inak by dnd-kit mohol trafiť nesprávny seat).
 */
const CHIP_SLOT_PX = 100;
const CHIP_SLOT_HEIGHT_PX = 44;
const LONG_DISTRIBUTION_RATIO =
  SEAT_RECT_LONG_RIGHT - SEAT_RECT_LONG_LEFT; // 0.84
const SHORT_DISTRIBUTION_RATIO =
  SEAT_RECT_SHORT_BOTTOM - SEAT_RECT_SHORT_TOP; // 0.44

/**
 * „Prirodzená" veľkosť vizualizácie pre daný stôl — rastie s počtom
 * miest, aby chipy mali vždy dosť priestoru a nekryli sa.
 *
 * Odvodenie formuly pre rectangle šírku:
 *   - chipy na dlhej strane sú distribuované rovnomerne v pruhu širokom
 *     `LONG_DISTRIBUTION_RATIO` (84 % kontajnera)
 *   - vzdialenosť medzi stredmi dvoch susedných chipov = pruh / (N+1)
 *   - aby sa chipy nekryli, musí byť táto vzdialenosť ≥ `CHIP_SLOT_PX`
 *   - z toho: `container_width ≥ (long+1) × CHIP_SLOT_PX / RATIO`
 *
 * Pre kruh je analogicky obvod stoličiek = 2π × 0.42 × šírka, musíme
 * tam napchať `n` chipov vedľa seba. Z toho `width ≥ n × CHIP_SLOT_PX /
 * (2π × 0.42)` ≈ `n × CHIP_SLOT_PX / 2.64`.
 */
export function getIdealLayoutSize(table: SeatingTable): {
  width: number;
  height: number;
} {
  if (table.shape === "rectangle") {
    const long = Math.max(1, table.seatsLong ?? 1);
    const short = Math.max(0, table.seatsShort ?? 0);

    // Minimálna šírka tak, aby chipy na dlhej strane mali spacing >= chip.
    const minWidthForLong = Math.ceil(
      ((long + 1) * CHIP_SLOT_PX) / LONG_DISTRIBUTION_RATIO,
    );
    const width = Math.max(240, minWidthForLong);

    // Minimálna výška: analogicky k šírke — vertikálne spacing medzi
    // chipmi na krátkej strane musí byť >= výška chipu + medzera.
    // Pre short=0 (iba 2 chipy na dlhých stranách, nič po bokoch)
    // potrebujeme len tvar stola + horný/dolný rad.
    const minHeightForShort =
      short > 0
        ? Math.ceil(((short + 1) * CHIP_SLOT_HEIGHT_PX) / SHORT_DISTRIBUTION_RATIO)
        : 0;
    const height = Math.max(180, minHeightForShort);
    return { width, height };
  }

  const n = Math.max(1, table.capacity);
  const minForCircle = Math.ceil((n * CHIP_SLOT_PX) / (2 * Math.PI * SEAT_CIRCLE_RADIUS));
  const size = Math.max(200, minForCircle);
  return { width: size, height: size };
}

export function getSeatPositions(table: SeatingTable): SeatPos[] {
  if (table.shape === "rectangle") {
    const long = Math.max(1, table.seatsLong ?? 1);
    const short = Math.max(0, table.seatsShort ?? 0);

    const seats: SeatPos[] = [];
    let idx = 0;

    // top (left → right)
    for (let i = 0; i < long; i++) {
      const x =
        SEAT_RECT_LONG_LEFT +
        ((SEAT_RECT_LONG_RIGHT - SEAT_RECT_LONG_LEFT) * (i + 1)) / (long + 1);
      seats.push({ index: idx++, x, y: SEAT_RECT_TOP_Y, side: "top" });
    }
    // right (top → bottom)
    for (let i = 0; i < short; i++) {
      const y =
        SEAT_RECT_SHORT_TOP +
        ((SEAT_RECT_SHORT_BOTTOM - SEAT_RECT_SHORT_TOP) * (i + 1)) / (short + 1);
      seats.push({ index: idx++, x: SEAT_RECT_RIGHT_X, y, side: "right" });
    }
    // bottom (right → left)
    for (let i = 0; i < long; i++) {
      const x =
        SEAT_RECT_LONG_RIGHT -
        ((SEAT_RECT_LONG_RIGHT - SEAT_RECT_LONG_LEFT) * (i + 1)) / (long + 1);
      seats.push({ index: idx++, x, y: SEAT_RECT_BOTTOM_Y, side: "bottom" });
    }
    // left (bottom → top)
    for (let i = 0; i < short; i++) {
      const y =
        SEAT_RECT_SHORT_BOTTOM -
        ((SEAT_RECT_SHORT_BOTTOM - SEAT_RECT_SHORT_TOP) * (i + 1)) / (short + 1);
      seats.push({ index: idx++, x: SEAT_RECT_LEFT_X, y, side: "left" });
    }
    return seats;
  }

  // circle
  const n = Math.max(1, table.capacity);
  const seats: SeatPos[] = [];
  for (let i = 0; i < n; i++) {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
    seats.push({
      index: i,
      x: 0.5 + SEAT_CIRCLE_RADIUS * Math.cos(angle),
      y: 0.5 + SEAT_CIRCLE_RADIUS * Math.sin(angle),
      side: "around",
    });
  }
  return seats;
}
