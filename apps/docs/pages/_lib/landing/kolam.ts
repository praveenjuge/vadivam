export const columns = 18;
export const rows = 5;
export const cell = 1280 / columns;
export const top = 4;

const hands = 6;
// Seeds whose pattern closes into one unbroken line, the way a sikku kolam is drawn.
const seeds = [
  24, 205, 256, 262, 315, 429, 433, 597, 727, 1691, 1854, 1919, 2030, 2047,
  2069, 2137, 2235, 2261, 2274, 2374, 2888, 2971, 3088, 3460, 3909, 3923, 4160,
  4554, 4582, 4641, 4718, 4728, 4964, 5062, 5145, 5193, 5415, 5531, 5554, 5602,
];

type Point = readonly [number, number];
type Curve = [Point, Point, Point, Point];

/** One hand's share of the line. `cuts[i]` is where curve `i` starts in `d`. */
type Stroke = { curves: Curve[]; cuts: number[]; d: string };

export type Kolam = { strokes: Stroke[]; curvesPerHand: number; d: string };

function randomFrom(seed: number) {
  let state = Math.imul(seed, 2654435761) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const at = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;
const between = (from: Point, to: Point, share: number): Point => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
];

export function shuffled<T>(items: readonly T[], turn: number) {
  const random = randomFrom(turn + 99);
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other]!, result[index]!];
  }
  return result;
}

/** Goes round each dot on a closed side and straight across on an open one. */
export function kolam(turn: number): Kolam {
  const random = randomFrom(seeds[turn % seeds.length]!);
  const choices = new Map<string, boolean>();
  const isOpen = (axis: string, column: number, row: number) => {
    const key = `${axis}${column},${row}`;
    if (!choices.has(key)) choices.set(key, random() > 0.3);
    return choices.get(key)!;
  };
  // Mirrored left to right and top to bottom.
  const across = (column: number, row: number) =>
    column >= 0 &&
    column <= columns - 2 &&
    isOpen(
      "v",
      Math.min(column, columns - 2 - column),
      Math.min(row, rows - 1 - row),
    );
  const down = (column: number, row: number) =>
    row >= 0 &&
    row <= rows - 2 &&
    isOpen(
      "h",
      Math.min(column, columns - 1 - column),
      Math.min(row, rows - 2 - row),
    );

  const sides: Point[] = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];
  const radius = cell / 2;
  const openSides: boolean[][] = [];
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < columns; column++)
      openSides.push([
        down(column, row - 1),
        across(column, row),
        down(column, row),
        across(column - 1, row),
      ]);

  const corner = (column: number, row: number, side: number): Curve => {
    const open = openSides[row * columns + column]!;
    const next = (side + 1) % 4;
    const from = sides[side]!;
    const to = sides[next]!;
    const fromReach = radius * (open[side] ? 1 : 0.86);
    const toReach = radius * (open[next] ? 1 : 0.86);
    const pull = radius * 0.5;
    const x = column * cell + radius;
    const y = row * cell + radius + top;
    const diagonal: Point = [
      (to[0] - from[0]) * Math.SQRT1_2,
      (to[1] - from[1]) * Math.SQRT1_2,
    ];
    const leaving = open[side] ? diagonal : to;
    const arriving: Point = open[next] ? diagonal : [-from[0], -from[1]];
    return [
      [x + from[0] * fromReach, y + from[1] * fromReach],
      [
        x + from[0] * fromReach + leaving[0] * pull,
        y + from[1] * fromReach + leaving[1] * pull,
      ],
      [
        x + to[0] * toReach - arriving[0] * pull,
        y + to[1] * toReach - arriving[1] * pull,
      ],
      [x + to[0] * toReach, y + to[1] * toReach],
    ];
  };

  const seen = new Set<string>();
  const line: Curve[] = [];
  let column = columns / 2 - 1;
  let row = 0;
  let side = 0;
  let clockwise = true;
  while (!seen.has(`${column},${row},${side}`)) {
    seen.add(`${column},${row},${side}`);
    const curve = corner(column, row, side);
    line.push(clockwise ? curve : (curve.reverse() as Curve));
    const exit = clockwise ? (side + 1) % 4 : side;
    if (openSides[row * columns + column]![exit]) {
      const entry = (exit + 2) % 4;
      column += sides[exit]![0];
      row += sides[exit]![1];
      side = clockwise ? (entry + 3) % 4 : entry;
      clockwise = !clockwise;
    } else side = clockwise ? exit : (exit + 3) % 4;
  }

  // Each hand starts where another will finish, so they all close up together.
  const curvesPerHand = line.length / hands;
  const strokes = Array.from({ length: hands }, (_, hand): Stroke => {
    const curves = line.slice(
      hand * curvesPerHand,
      hand * curvesPerHand + curvesPerHand,
    );
    const cuts: number[] = [];
    let d = `M${at(curves[0]![0])}`;
    for (const curve of curves) {
      cuts.push(d.length);
      d += `C${at(curve[1])} ${at(curve[2])} ${at(curve[3])}`;
    }
    return { curves, cuts, d };
  });
  return { strokes, curvesPerHand, d: strokes.map(({ d }) => d).join("") };
}

/** The line with `share` (0 to 1) of every hand's stroke drawn. */
export function drawnTo({ strokes, curvesPerHand, d }: Kolam, share: number) {
  if (share >= 1) return d;
  const position = share * curvesPerHand;
  const index = Math.floor(position);
  const part = position - index;
  return strokes
    .map(({ curves, cuts, d: whole }) => {
      const curve = curves[index];
      if (!curve) return whole;
      const [start, first, second, end] = curve;
      const a = between(start, first, part);
      const b = between(first, second, part);
      const c = between(second, end, part);
      const e = between(a, b, part);
      const tip = between(e, between(b, c, part), part);
      return `${whole.slice(0, cuts[index])}C${at(a)} ${at(e)} ${at(tip)}`;
    })
    .join("");
}
