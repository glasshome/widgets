import type { Part } from "../_energy-shared/bands";
import { grown } from "../_energy-shared/grown";
import type { Slot } from "./slots";

export type Fact = "sun" | "cell" | "buy";

export interface FactSpot {
  key: Fact;
  /** The whole block: its edges, its middle and its height. */
  l: number;
  r: number;
  y: number;
  high: number;
  photo: { x: number; y: number; w: number };
  /** The soft light behind the photo, across. */
  pool?: number;
  words?: { x: number; side: "left" | "right"; room: number; small: boolean };
}

type NumberSize = "home" | "home-m" | "home-s";

export interface DayPlan {
  scale: number;
  number: { x: number; y: number; room: number; high: number; size: NumberSize };
  /** `by` hours share a bar. */
  bars: { x0: number; x1: number; base: number; tall: number; by: number };
  facts: FactSpot[];
  /** Where the labels under the bars start. */
  axis?: number;
  /** `across` reaches from edge to edge and stands on `y`; the other hangs from it at the right. */
  picker?: { x: number; y: number; across: boolean };
  /** The highest pale bar is named. */
  names: boolean;
}

interface Asked {
  facts: readonly Fact[];
  /** Hours or days in the period. */
  bars: number;
}

const PHOTO: Record<Fact, { w: number; high: number }> = {
  sun: { w: 72, high: 42 },
  cell: { w: 28, high: 70 },
  buy: { w: 35, high: 71 },
};
/** The narrowest a bar's share of the width may be. */
const THIN = { hour: 7.5, day: 4 };

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

function perBar(width: number, bars: number): number {
  if (bars <= 7) return 1;
  const thin = bars > 25 ? THIN.day : THIN.hour;
  return [1, 2].find((by) => (width / bars) * by >= thin) ?? 3;
}

function line(w: number, h: number, bars: number): DayPlan {
  const room = w < 170 ? w * 0.48 : Math.min(w * 0.58, 170);
  const [x0, x1] = [16 + room + 5, w - 14];
  const tall = Math.min(60, h - 28);
  return {
    scale: 1,
    number: { x: 16, y: h / 2, room, high: 40, size: "home-s" },
    bars: { x0, x1, base: h / 2 + tall / 2, tall, by: perBar(x1 - x0, bars) },
    facts: [],
    names: false,
  };
}

/** A compact fact, and the air after it. */
const COMPACT: Record<Fact, { photo: number; air: number; wide: number }> = {
  sun: { photo: 30, air: 6, wide: 96 },
  cell: { photo: 16, air: 7, wide: 83 },
  buy: { photo: 20, air: 7, wide: 87 },
};
const AIR = 6;
const across = (facts: readonly Fact[]) => facts.reduce((all, key) => all + COMPACT[key].wide, 0);

/** Facts side by side from `from`, with `more` px between two beyond what they need. */
function row(facts: readonly Fact[], from: number, y: number, more = 0): FactSpot[] {
  return facts.map((key, i) => {
    const { photo, air, wide } = COMPACT[key];
    const l = from + across(facts.slice(0, i)) + i * more;
    const r = l + wide + (i < facts.length - 1 ? more : 0) - AIR;
    const x = l + photo + air;
    return {
      key,
      l,
      r,
      y,
      high: 40,
      photo: { x: l + photo / 2, y, w: photo },
      pool: 54,
      words: { x, side: "left", room: r - x, small: true },
    };
  });
}

function small(w: number, h: number, { facts, bars }: Asked): DayPlan {
  const area = { x0: 14, x1: w - 14, base: h - 16, tall: h - 92, by: perBar(w - 28, bars) };
  const plan = { scale: 1, bars: area, names: false };
  const first = w - 6 - across(facts);
  if (facts.length > 1 && first >= 130) {
    return {
      ...plan,
      number: { x: 15, y: 34, room: first - 21, high: 40, size: "home-s" },
      facts: row(facts, first, 34),
    };
  }
  const key = facts.includes("sun") ? "sun" : "buy";
  const phone = w < 190;
  const photo = key === "sun" ? (phone ? 38 : 46) : 25;
  const x = w - (key === "sun" ? (phone ? 31 : 40) : phone ? 24 : 32);
  const high = (PHOTO[key].high / PHOTO[key].w) * photo;
  const l = x - photo / 2;
  return {
    ...plan,
    number: { x: 15, y: 34, room: l - 15 - (phone ? 2 : 4), high: 40, size: "home-s" },
    facts: [{ key, l, r: x + photo / 2, y: 36, high, photo: { x, y: 36, w: photo } }],
  };
}

const NUMBER_ROOM: Record<NumberSize, number> = { home: 98, "home-m": 82, "home-s": 62 };

function middle(w: number, h: number, { facts, bars }: Asked): DayPlan {
  const tallBox = h > 300;
  const base = h - (tallBox ? 76 : 68);
  const alone = facts.length === 1;
  const firstOf = (some: readonly Fact[]) => w - 6 - across(some);
  const sizeAt = (first: number) =>
    (["home", "home-m"] as const).find((size) => 20 + NUMBER_ROOM[size] + AIR <= first);
  const fits = sizeAt(firstOf(facts)) !== undefined;
  const below = !alone && !fits && tallBox;
  const shown = fits || below ? facts : facts.filter((key) => key !== "cell");
  const more = Math.max(0, (w - 28 - across(facts)) / facts.length);
  const size = sizeAt(firstOf(shown)) ?? "home-s";
  const spare = firstOf(shown) - 20 - NUMBER_ROOM[size] - AIR;
  const between = Math.max(1, shown.length - 1);
  const apart = clamp(spare / (between + 1), 0, 10);
  const first = firstOf(shown) - apart * between;
  const pylon: FactSpot = {
    key: "buy",
    l: w - 62,
    r: w - 27,
    y: 48,
    high: 71,
    photo: { x: w - 44, y: 48, w: 35 },
    pool: 84,
  };
  const clear = below ? 130 : tallBox ? 110 : 94;
  const end = alone ? pylon.l : below ? w - 14 : first;
  return {
    scale: 1,
    number: { x: 20, y: 43, room: end - 20 - AIR, high: 56, size: sizeAt(end) ?? "home-s" },
    bars: { x0: 18, x1: w - 18, base, tall: base - clear, by: perBar(w - 36, bars) },
    facts: alone ? [pylon] : below ? row(facts, 18, 104, more) : row(shown, first, 42, apart),
    axis: base + 6,
    picker: { x: 10, y: h - 7, across: true },
    names: tallBox && !below,
  };
}

/** The picker's longest names, with its own distance to the edge. */
const PICKER = 258;
/** From here the picker fits beside the number. */
const WIDE = 600;

function wide(w: number, h: number, { facts, bars }: Asked): DayPlan {
  const vast = w >= 700 && h >= 420;
  const x = vast ? 184 : 160;
  const k = vast ? 1.25 : 1;
  const edge = x - (vast ? 58 : 46);
  const x0 = vast ? 284 : 236;
  const pitch = Math.min(vast ? 150 : 106, (h - 16) / facts.length);
  const base = h - 46;
  return {
    scale: 1,
    number: { x: x0 + 4, y: vast ? 56 : 46, room: w - x0 - PICKER - AIR, high: 56, size: "home" },
    bars: {
      x0,
      x1: w - 22,
      base,
      tall: h - (vast ? 196 : 158),
      by: perBar(w - 22 - x0, bars),
    },
    facts: facts.map((key, i) => {
      const y = h / 2 + (i - (facts.length - 1) / 2) * pitch;
      const across = PHOTO[key].w * k;
      return {
        key,
        l: 14,
        r: x + across / 2,
        y,
        high: Math.max(58, PHOTO[key].high * k),
        photo: { x, y, w: across },
        pool: Math.min(vast ? 150 : 120, pitch * 1.13),
        words: { x: edge, side: "right", room: edge - 14, small: false },
      };
    }),
    axis: base + 8,
    picker: { x: 16, y: vast ? 26 : 18, across: false },
    names: true,
  };
}

/** Where everything stands in a widget this big. */
export function layoutDay(box: { w: number; h: number }, asked: Asked): DayPlan {
  const { w, h } = box;
  if (h < 110) return line(w, h, asked.bars);
  if (w < 300 || h < 200) return small(w, h, asked);
  if (w < WIDE) return middle(w, h, asked);
  const scale = clamp(Math.min(w / 832, h / 500), 1, 1.3);
  const plan = wide(w / scale, h / scale, asked);
  return { ...grown(plan, scale), scale, bars: { ...grown(plan.bars, scale), by: plan.bars.by } };
}

export interface Rect {
  slot: number;
  part: Part | "spare" | "none";
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}

export interface Shape {
  part: Rect["part"];
  d: string;
}

const short = (value: number) => Math.round(value * 100) / 100;

function boxed({ x, y, w, h, r }: Rect): string {
  const high = Math.max(2, h);
  const round = Math.min(r, w / 2, high / 2);
  const c = short(round);
  const [across, down] = [short(w - 2 * round), short(high - 2 * round)];
  const turn = (dx: number, dy: number) => `a${c} ${c} 0 0 1 ${dx} ${dy}`;
  return `M${short(x + round)} ${short(y)}h${across}${turn(c, c)}v${down}${turn(-c, c)}h${-across}${turn(-c, -c)}v${-down}${turn(c, -c)}z`;
}

/** The bars as one shape per colour: a node for each bar costs the realm a hundred. */
export function shapesOf(rects: readonly Rect[]): Shape[] {
  const shapes = new Map<Rect["part"], string>();
  for (const rect of rects) shapes.set(rect.part, (shapes.get(rect.part) ?? "") + boxed(rect));
  return [...shapes].map(([part, d]) => ({ part, d }));
}

const STACK = [
  ["sun", "sun"],
  ["cell", "cell"],
  ["buy", "grid"],
  ["spare", "spare"],
] as const;
const GAP = 1.5;
const SEEN = 2.5;
const STUB = 3;
/** Under this many kWh a slot counts as empty. */
const TRACE = 0.02;
const WORTH_NAMING = 0.4;
/** Half of the words over a pale bar, with their air. */
const NAME_REACH = 28;
const NAME_EDGE = 24;

/** A stack per slot: what the home ran on, and what was spare on top. */
export function barsOf(
  slots: readonly Slot[],
  area: { x0: number; x1: number; base: number; tall: number },
  scale = 1,
): { rects: Rect[]; spare?: { x: number; y: number } } {
  const { x0, x1, base, tall } = area;
  const step = (x1 - x0) / Math.max(1, slots.length);
  const w = step * (slots.length < 10 ? 0.56 : 0.7);
  const round = Math.min(w / 2.6, 6);
  const whole = (slot: Slot) => slot.sun + slot.cell + slot.buy + slot.spare;
  const most = Math.max(0, ...slots.map(whole));
  const per = most > 0 ? tall / most : 0;
  const rects = slots.flatMap((slot, i): Rect[] => {
    const x = x0 + i * step + (step - w) / 2;
    let y = base;
    const stack = STACK.flatMap(([key, part]): Rect[] => {
      const high = slot[key] * per;
      if (high < SEEN) return [];
      y -= high;
      return [{ slot: i, part, x, y, w, h: high - GAP, r: Math.min(round, high / 2) }];
    });
    if (stack.length > 0) return stack;
    const main = STACK.reduce((a, b) => (slot[b[0]] > slot[a[0]] ? b : a));
    const part = whole(slot) > TRACE ? main[1] : "none";
    return [{ slot: i, part, x, y: base - STUB, w, h: STUB, r: STUB / 2 }];
  });
  const reach = NAME_REACH * scale;
  const middle = (i: number) => x0 + (i + 0.5) * step;
  const peak = (i: number) =>
    slots.every(
      (other, n) =>
        Math.abs(middle(n) - middle(i)) >= reach + w / 2 ||
        whole(other) <= whole(slots[i] ?? other),
    );
  const named = slots
    .map((slot, i) => ({ slot, i }))
    .filter(
      ({ slot, i }) =>
        slot.spare >= WORTH_NAMING &&
        Math.min(middle(i) - x0, x1 - middle(i)) >= NAME_EDGE * scale &&
        peak(i),
    )
    .sort((a, b) => b.slot.spare - a.slot.spare)[0];
  return named
    ? { rects, spare: { x: middle(named.i), y: base - whole(named.slot) * per } }
    : { rects };
}
