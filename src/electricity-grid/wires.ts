import type { Line, Point } from "../_energy-shared/bands";
import { emsOf } from "../_energy-shared/ems";
import { grown } from "../_energy-shared/grown";
import { PYLON, WIRE_TIPS } from "../_energy-shared/pylon";

export interface Tower {
  x: number;
  y: number;
  h: number;
  depth: "near" | "far" | "farther";
}

interface Wire {
  line: Line;
  width: number;
  lit: boolean;
}

export type HeadSize = "home" | "home-m" | "home-s" | "home-xs";

interface Head {
  x: number;
  y: number;
  room: number;
  high: number;
  size: HeadSize;
  /** What stands under the verdict. */
  under: "why" | "share" | "nothing";
}

export interface GridPlan {
  scale: number;
  /** From the furthest to the nearest. */
  towers: Tower[];
  wires: Wire[];
  head: Head;
  facts: { x: number; y: number; room: number; high: number; small: boolean }[];
  /** The wires come out of the glass after this many px, clear of the text. */
  fade?: number;
}

type Place = Omit<GridPlan, "wires" | "scale"> & { sag: number };

const RATIO = PYLON.ratio;
const AIR = 6;
/** Two rows high: one line on top, the wires, then the facts. */
const FLAT = 200;
/** Three rows high, and wide enough for a second tower further off. */
const LOW = 260;
const VAST = 700;
const flatHead = { y: 26, high: 34, size: "home-m", under: "nothing" } as const;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Where text down to this height has to stop: the mast, the shorter first arm, then the whole tower. */
function stopAt({ x, y, h }: Tower, bottom: number): number {
  const down = (bottom - y) / h + 0.5;
  const reach = down <= 0.12 ? 0.05 : down <= 0.3 ? RATIO * 0.33 : RATIO / 2;
  return x - h * reach - AIR;
}

function factRow(xs: readonly number[], y: number, end: number, small: boolean) {
  const high = small ? 31 : 41;
  return xs.map((x, i) => ({
    x,
    y,
    room: Math.min(xs[i + 1] === undefined ? end : (xs[i + 1] ?? end) - AIR, end) - x,
    high,
    small,
  }));
}

function low(w: number, h: number): Place {
  const narrow = w < 170;
  const high = Math.min(narrow ? 48 : 62, h - 8);
  const near: Tower = { x: w - (narrow ? 22 : 30), y: h / 2, h: high, depth: "near" };
  const roomy = w >= 368;
  const until = Math.min(near.x - 44, Math.max(near.x - 66, 326));
  const from = Math.min(210, w - 198);
  const facts = roomy ? factRow([from, from + 52], h / 2, until, true) : [];
  const end = facts[0]?.x ?? near.x - (high * RATIO) / 2;
  return {
    towers: [near],
    head: {
      x: 16,
      y: h / 2,
      room: end - AIR - 16,
      high: 39,
      size: "home-s",
      under: roomy ? "why" : "share",
    },
    facts,
    fade: until - 4,
    sag: 0.17,
  };
}

function small(w: number, h: number): Place {
  const tall = h >= 240;
  const high = tall ? Math.min(h - 118, w * 1.2) : Math.min(h - 38, w * 0.6);
  const x = tall ? w * 0.6 : w - Math.max(w < 190 ? 37 : 40, (high * RATIO) / 2 + 11);
  const ground = tall ? 9 : 9 + (h - 38 - high) / 3;
  const near: Tower = { x, y: h - ground - high / 2, h: high, depth: "near" };
  const head = { x: 15, y: 24, high: 25, size: "home-s", under: "nothing" } as const;
  const end = tall ? w - 12 : near.x - (high * RATIO) / 2 - 2;
  const second = w < 190 ? 60 : 66;
  const xs = end - second >= 46 ? [15, second] : [15];
  return {
    towers: [near],
    head: { ...head, room: Math.min(w - 12, stopAt(near, 37)) - head.x },
    facts: factRow(xs, tall ? 66 : h - 30, end, true),
    sag: 0.03,
  };
}

function middle(w: number, h: number): Place {
  const flat = h < FLAT;
  const narrow = w < 360;
  const high = Math.min(h - (h < 300 ? 40 : 36), w * (narrow ? 0.62 : 0.715));
  const near: Tower = {
    x: w - (narrow ? 6 : 10) - (high * RATIO) / 2,
    y: h - (h < 300 ? 14 : 18) - high / 2 - (flat ? 4 : 0),
    h: high,
    depth: "near",
  };
  const head = flat
    ? { x: 20, ...flatHead }
    : ({ x: 20, y: 43, high: 51, size: "home-m", under: "why" } as const);
  const end = near.x - (high * RATIO) / 2 - AIR;
  return {
    towers: [near],
    head: { ...head, room: stopAt(near, head.y + head.high / 2) - head.x },
    facts: factRow([20, narrow ? 104 : 132], h - (flat ? 29 : 40), end, false),
    sag: flat ? 0.03 : h < 300 ? 0.09 : 0.17,
  };
}

function farTowers(w: number, h: number): Tower[] {
  const deep = Math.min(h, w * 0.6);
  if (w < VAST) return [{ x: w * 0.55, y: h * 0.54, h: deep * 0.42, depth: "far" }];
  const [first, second] = h < LOW ? [0.55, 0.69] : [0.397, 0.56];
  return [
    { x: w * first, y: h * 0.56, h: deep * 0.3, depth: "farther" },
    { x: w * second, y: h * 0.54, h: deep * 0.52, depth: "far" },
  ];
}

/** What a wide box says on top, its facts' height over the ground, and how far a wire hangs into the words. */
function wideWords(
  h: number,
  vast: boolean,
): { head: Omit<Head, "room">; up: number; dip: number } {
  const x = vast ? 26 : 20;
  if (h < FLAT) return { head: { x, ...flatHead }, up: 29, dip: 0 };
  const head = { x, y: vast ? 56 : 46, high: 55, size: "home", under: "why" } as const;
  if (h < LOW) return { head, up: 40, dip: vast ? 0 : 12 };
  return { head, up: vast ? 48 : 40, dip: 0 };
}

function wide(w: number, h: number): Place {
  const vast = w >= VAST;
  const high = Math.min(h - 36, w * 0.56);
  const near: Tower = {
    x: w - (vast ? 23 : 40) - (high * RATIO) / 2,
    y: h - 18 - high / 2,
    h: high,
    depth: "near",
  };
  const towers = [...farTowers(w, h), near];
  const { head, up, dip } = wideWords(h, vast);
  const { x } = head;
  const bottom = head.y + head.high / 2;
  const first = towers.find((tower) => tower.y - tower.h / 2 < bottom) ?? near;
  const y = h - up;
  const under = towers.find((tower) => tower.y + tower.h / 2 > y - 21) ?? near;
  const gap = vast ? 124 : 104;
  return {
    towers,
    head: { ...head, room: stopAt(first, bottom) - x - dip },
    facts: factRow([x, x + gap, x + 2 * gap], y, stopAt(under, h), false),
    sag: h < FLAT ? 0.03 : h < 300 ? 0.09 : 0.17,
  };
}

const SPAN = 10;
const PAIR = 1 / 28;

const tip = (tower: Tower, side: "l" | "r", row: number): Point => {
  const [x, y] = WIRE_TIPS[side][row] ?? [0.5, 0.5];
  return [tower.x + (x - 0.5) * tower.h * RATIO, tower.y + (y - 0.5) * tower.h];
};

const said = (point: Point) => point.map((value) => Math.round(value * 10) / 10).join(" ");

/** One wire, hanging from tower to tower and off both edges. */
function wire(w: number, towers: readonly Tower[], sag: number, row: number, pair: number): Line {
  const points: Point[] = [];
  const breaks = new Set<number>();
  let d = "";
  const hang = (from: Point, over: Point, to: Point) => {
    d += `M${said(from)}Q${said(over)} ${said(to)}`;
    if (points.length > 0) breaks.add(points.length - 1).add(points.length);
    for (let i = 0; i <= SPAN; i++) {
      const t = i / SPAN;
      const at = (axis: 0 | 1) =>
        (1 - t) ** 2 * from[axis] + 2 * t * (1 - t) * over[axis] + t * t * to[axis];
      points.push([at(0), at(1)]);
    }
  };
  for (const [i, tower] of towers.entries()) {
    const { h } = tower;
    const gap = pair * h * PAIR;
    const [lx, ly] = tip(tower, "l", row);
    const [rx, ry] = tip(tower, "r", row);
    const before = towers[i - 1];
    if (before) {
      const [px, py] = tip(before, "r", row);
      hang([px, py], [(px + lx) / 2, (py + ly) / 2 + h * 0.11 + gap], [lx, ly]);
    } else {
      hang([-8, ly + h * sag * 0.7 + gap], [lx * 0.5, ly + h * sag + gap], [lx, ly]);
    }
    if (i === towers.length - 1) {
      hang([rx, ry], [(rx + w) / 2, ry + h * 0.09 + gap], [w + 8, ry + h * 0.06 + gap]);
    }
  }
  return { d, points, breaks };
}

const ROWS = [0, 1, 2];
const PAIRS = [0, 1];

/** Where the towers, the wires and the words stand in a widget this big. */
export function gridPlan(box: { w: number; h: number }, cleanPct: number): GridPlan {
  const { w, h } = box;
  const scale = clamp(Math.min(w / 832, h / 500), 1, 1.3);
  const place = (() => {
    if (h < 110) return low(w, h);
    if (w < 300) return small(w, h);
    if (w < 500) return middle(w, h);
    return wide(w / scale, h / scale);
  })();
  const { sag, ...rest } = grown({ ...place, sag: place.sag / scale }, scale);
  const lit = Math.round((cleanPct / 100) * ROWS.length * PAIRS.length);
  const wires = ROWS.flatMap((row) =>
    PAIRS.map((pair): Wire => {
      const on = row * PAIRS.length + pair < lit;
      const width = (on ? 2.4 : 1.6) * scale;
      return { line: wire(w, rest.towers, sag, row, pair), width, lit: on };
    }),
  );
  return { ...rest, scale, wires };
}

const SIZES: readonly HeadSize[] = ["home", "home-m", "home-s", "home-xs"];
const EM: Record<HeadSize, number> = { home: 37, "home-m": 31, "home-s": 23, "home-xs": 20 };

/** The first text that fits, from the size asked down: every wording is tried before a smaller size. */
export function fitted(
  texts: readonly string[],
  room: number,
  size: HeadSize,
): { text: string; size: HeadSize } {
  const fits = SIZES.slice(SIZES.indexOf(size)).flatMap((at) =>
    texts.filter((text) => emsOf(text) * EM[at] <= room).map((text) => ({ text, size: at })),
  );
  return fits[0] ?? { text: texts.at(-1) ?? "", size: "home-xs" };
}
