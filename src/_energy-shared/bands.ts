import { type Point, polygon } from "../common/art/polygon";

export type { Point };
export type Part = "sun" | "grid" | "cell";

/** The middle of a band: a path to stroke, and points evenly along it. */
export interface Line {
  d: string;
  points: readonly Point[];
  /** Points where the line is broken: it has no width there. */
  breaks?: ReadonlySet<number>;
}

export interface Ribbon {
  id: string;
  line: Line;
  width: number;
  colour: Part | "other" | "use";
  from: Point;
  to: Point;
  /** The end that fades out instead of touching something; "into" fades just behind a picture. */
  open?: "start" | "end" | "into";
  /** Keeps its source's colour all the way: it arrives nowhere on the glass. */
  flat?: boolean;
  along: "x" | "y";
}

export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

const round = (value: number) => Math.round(value * 10) / 10;

const POINTS = 24;
const SAMPLES = 96;

/** Middles of bands stacked side by side around `mid`; one with no width takes no room. */
export function pack(mid: number, gap: number, widths: readonly number[]): number[] {
  const live = widths.filter((width) => width > 0);
  const all = live.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, live.length - 1);
  let at = mid - all / 2;
  return widths.map((width) => {
    const middle = at + width / 2;
    if (width > 0) at += width + gap;
    return middle;
  });
}

const cubic = ([a, b, c, d]: readonly [Point, Point, Point, Point], t: number): Point => {
  const u = 1 - t;
  const at = (axis: 0 | 1) =>
    u ** 3 * a[axis] + 3 * u * u * t * b[axis] + 3 * u * t * t * c[axis] + t ** 3 * d[axis];
  return [at(0), at(1)];
};

const curve = (points: readonly [Point, Point, Point, Point]): Point[] =>
  Array.from({ length: SAMPLES + 1 }, (_, i) => cubic(points, i / SAMPLES));

/** `count` points an equal walk apart along `path`, its two ends included. */
function evenly(path: readonly Point[], count = POINTS): Point[] {
  const walked = [0];
  for (const [i, [x, y]] of path.entries()) {
    const before = path[i - 1];
    if (before) walked.push((walked[i - 1] ?? 0) + Math.hypot(x - before[0], y - before[1]));
  }
  const length = walked[walked.length - 1] ?? 0;
  let at = 0;
  return Array.from({ length: count }, (_, i) => {
    const goal = (length * i) / (count - 1);
    while (at < path.length - 2 && (walked[at + 1] ?? 0) < goal) at++;
    const a = path[at] ?? [0, 0];
    const b = path[at + 1] ?? a;
    const step = (walked[at + 1] ?? 0) - (walked[at] ?? 0);
    const t = step > 0 ? (goal - (walked[at] ?? 0)) / step : 0;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });
}

/** Level out of the object for `run`, then level into where it arrives. */
export function glide(from: Point, to: Point, run: number): Line {
  const [x0, y0] = from;
  const [x1, y1] = to;
  const start = x0 + run;
  const bend = (start + x1) / 2;
  return {
    d: `M${x0} ${y0}H${start}C${bend} ${y0} ${bend} ${y1} ${x1} ${y1}`,
    points: evenly([from, ...curve([[start, y0], [bend, y0], [bend, y1], to])]),
  };
}

/** Out past both ends by `out`, and back in from the same side. */
export function curl(from: Point, to: Point, out: number): Line {
  const [x0, y0] = from;
  const [x1, y1] = to;
  const bend = x0 + out;
  return {
    d: `M${x0} ${y0}C${bend} ${y0} ${bend} ${y1} ${x1} ${y1}`,
    points: evenly(curve([from, [bend, y0], [bend, y1], to])),
  };
}

export function boundsOf(line: Line, width: number): Bounds {
  const xs = line.points.map(([x]) => x);
  const ys = line.points.map(([, y]) => y);
  const [x, y] = [Math.min(...xs) - width / 2, Math.min(...ys) - width / 2];
  return { x, y, w: Math.max(...xs) + width / 2 - x, h: Math.max(...ys) + width / 2 - y };
}

/** The band's outline as a clip-path in percent of `box`, `width` wide measured across the line. */
export function strip(line: Line, width: number, box: Bounds): string {
  const side = (sign: 1 | -1) =>
    line.points.map(([x, y], i): Point => {
      const [ax, ay] = line.points[i - 1] ?? [x, y];
      const [bx, by] = line.points[i + 1] ?? [x, y];
      const length = Math.hypot(bx - ax, by - ay) || 1;
      const off = line.breaks?.has(i) ? 0 : (sign * width) / 2 / length;
      return [
        ((x - (by - ay) * off - box.x) / box.w) * 100,
        ((y + (bx - ax) * off - box.y) / box.h) * 100,
      ];
    });
  return polygon([...side(1), ...side(-1).reverse()]);
}

const STEPS = 12;
const MOST_MARKS = 4;

/** The way along a line as transforms, evenly spaced and each turned to face forward. */
export function walk(line: Line): string[] {
  const points = evenly(line.points, STEPS + 1);
  let turn = 0;
  return points.map(([x, y], i) => {
    const [ax, ay] = points[i - 1] ?? [x, y];
    const [bx, by] = points[i + 1] ?? [x, y];
    const faced = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
    turn += ((((faced - turn + 180) % 360) + 360) % 360) - 180;
    return `translate(${round(x)}px, ${round(y)}px) rotate(${round(turn)}deg)`;
  });
}

export const lengthOf = ({ points }: Line) =>
  points.reduce((sum, [x, y], i) => {
    const [ax, ay] = points[i - 1] ?? [x, y];
    return sum + Math.hypot(x - ax, y - ay);
  }, 0);

/** How many marks run in a band: one for about every 50 px of it. */
export const marksOn = (line: Line) =>
  Math.min(MOST_MARKS, Math.max(1, Math.round(lengthOf(line) / 50)));

/** The narrowest band that holds a chevron one can make out. */
const CHEVRON_FROM = 9;

/** A chevron that fits across the band, or a streak of light where the band is too thin for one. */
export const markIn = (width: number) =>
  width >= CHEVRON_FROM
    ? { kind: "chevron" as const, w: Math.min(24, width * 0.7), h: Math.min(24, width * 0.7) }
    : { kind: "streak" as const, w: 24, h: Math.max(1.5, width * 0.6) };
