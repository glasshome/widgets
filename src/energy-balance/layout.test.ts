import { describe, expect, test } from "bun:test";
import { barsOf, type DayPlan, type Fact, layoutDay, shapesOf } from "./layout";
import type { Slot } from "./slots";

const BOXES = [
  [196, 70],
  [408, 70],
  [150, 70],
  [150, 156],
  [164, 156],
  [178, 156],
  [196, 156],
  [196, 328],
  [408, 156],
  [302, 156],
  [302, 242],
  [323, 242],
  [323, 328],
  [408, 242],
  [408, 328],
  [408, 500],
  [500, 242],
  [500, 328],
  [514, 242],
  [514, 328],
  [580, 242],
  [580, 500],
  [600, 242],
  [620, 242],
  [620, 328],
  [832, 328],
  [832, 500],
  [1280, 760],
] as const;

const slot = (over: Partial<Slot> = {}): Slot => ({
  start: 0,
  sun: 0,
  cell: 0,
  buy: 0,
  spare: 0,
  at: "past",
  ...over,
});

const ALL: Fact[] = ["sun", "cell", "buy"];
const SETS: Fact[][] = [["buy"], ["sun", "buy"], ["cell", "buy"], ALL];

interface Edges {
  l: number;
  r: number;
  t: number;
  b: number;
}
const apart = (a: Edges, b: Edges) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;

/** The picker as the browser draws its longest names: "Jour", "Semaine", "Mois". */
const PICKER = { w: 242, h: 36 };

function controlsOf({ picker, axis, bars }: DayPlan, w: number): [string, Edges][] {
  if (!picker || !axis) return [];
  const l = picker.across ? picker.x : w - picker.x - PICKER.w;
  const t = picker.across ? picker.y - PICKER.h : picker.y;
  return [
    ["labels", { l: bars.x0, r: bars.x1, t: axis, b: axis + 14 + 4 }],
    ["picker", { l, r: picker.across ? w - picker.x : l + PICKER.w, t, b: t + PICKER.h }],
  ];
}

/** Every block of a plan with the edges it may fill. */
function blocksOf(plan: DayPlan, w: number): [string, Edges][] {
  const { number, bars, facts } = plan;
  return [
    ...controlsOf(plan, w),
    [
      "number",
      {
        l: number.x,
        r: number.x + number.room,
        t: number.y - number.high / 2,
        b: number.y + number.high / 2,
      },
    ],
    ["bars", { l: bars.x0, r: bars.x1, t: bars.base - bars.tall, b: bars.base }],
    ...facts.map((fact): [string, Edges] => [
      fact.key,
      { l: fact.l, r: fact.r, t: fact.y - fact.high / 2, b: fact.y + fact.high / 2 },
    ]),
  ];
}

const everyPlan = () =>
  BOXES.flatMap(([w, h]) =>
    SETS.map((facts) => ({
      name: `${w}x${h} ${facts.join()}`,
      plan: layoutDay({ w, h }, { facts, bars: 24 }),
      w,
      h,
    })),
  );

/** The blocks that leave the box, and the pairs that touch. */
function faults(blocks: [string, Edges][], name: string, w: number, h: number): string[] {
  const inside = (at: Edges) => at.l >= 8 && at.t >= 0 && at.r <= w - 8 && at.b <= h;
  const out = blocks.filter(([, at]) => !inside(at)).map(([who]) => `${name} ${who} out`);
  const over = blocks.flatMap(([who, at], i) =>
    blocks
      .slice(i + 1)
      .filter(([, there]) => !apart(at, there))
      .map(([other]) => `${name} ${who} over ${other}`),
  );
  return [...out, ...over];
}

describe("layoutDay", () => {
  test("nothing leaves the box and no two blocks overlap, at every size and set of facts", () => {
    const wrong = everyPlan().flatMap(({ name, plan, w, h }) =>
      faults(blocksOf(plan, w), name, w, h),
    );
    expect(wrong).toEqual([]);
  });

  test("the bars keep room to be read", () => {
    for (const [w, h] of BOXES) {
      const { bars } = layoutDay({ w, h }, { facts: ALL, bars: 24 });
      expect(bars.x1 - bars.x0).toBeGreaterThan(40);
      expect(bars.tall).toBeGreaterThan(24);
    }
  });

  test("a number is never cut: 100% on its own, 128 kWh beside each picture", () => {
    const whole = { home: 98, "home-m": 82, "home-s": 62 };
    for (const [w, h] of BOXES) {
      for (const facts of SETS) {
        const { number, facts: spots } = layoutDay({ w, h }, { facts, bars: 24 });
        const name = `${w}x${h} ${facts.join()}`;
        expect(`${name} ${number.room >= whole[number.size]}`).toBe(`${name} true`);
        for (const { key, words } of spots) {
          if (words) expect(`${name} ${key} ${words.room >= 54}`).toBe(`${name} ${key} true`);
        }
      }
    }
  });

  test("a low wide box says what every source gave", () => {
    const { facts } = layoutDay({ w: 408, h: 156 }, { facts: ALL, bars: 24 });
    expect(facts.map(({ key, words }) => [key, words !== undefined])).toEqual([
      ["sun", true],
      ["cell", true],
      ["buy", true],
    ]);
  });

  test('on a phone two columns still hold "Own power today"', () => {
    for (const w of [164, 178, 196]) {
      const { number } = layoutDay({ w, h: 156 }, { facts: ALL, bars: 24 });
      expect(number.room).toBeGreaterThanOrEqual(94);
    }
  });

  test("a small box names the period in words, a bigger one has the picker", () => {
    const picks = (w: number, h: number) =>
      layoutDay({ w, h }, { facts: ALL, bars: 24 }).picker !== undefined;
    expect([picks(196, 70), picks(196, 156), picks(408, 156)]).toEqual([false, false, false]);
    expect([picks(323, 242), picks(408, 328), picks(832, 500)]).toEqual([true, true, true]);
  });

  test("under the bars the picker is as wide as the widget, beside the number as wide as its names", () => {
    const across = (w: number, h: number) =>
      layoutDay({ w, h }, { facts: ALL, bars: 24 }).picker?.across;
    expect([across(302, 242), across(408, 328), across(832, 500)]).toEqual([true, true, false]);
  });

  test("a month's three-digit number stands clear of the next picture", () => {
    const { facts } = layoutDay({ w: 408, h: 328 }, { facts: ALL, bars: 31 });
    const ends = facts.map(({ words }) => (words?.x ?? 0) + 50);
    const starts = facts.map(({ photo }) => photo.x - photo.w / 2);
    expect((starts[1] ?? 0) - (ends[0] ?? 0)).toBeGreaterThanOrEqual(12);
    expect((starts[2] ?? 0) - (ends[1] ?? 0)).toBeGreaterThanOrEqual(12);
  });

  test("hours and days share a bar where one alone would be a hair, a week never does", () => {
    const by = (w: number, h: number, bars: number) =>
      layoutDay({ w, h }, { facts: ALL, bars }).bars.by;
    expect([by(196, 70, 24), by(196, 156, 24), by(408, 328, 24), by(832, 500, 24)]).toEqual([
      3, 2, 1, 1,
    ]);
    expect([by(196, 70, 31), by(196, 156, 31), by(408, 70, 31)]).toEqual([3, 1, 1]);
    expect(by(196, 70, 7)).toBe(1);
  });

  test("one picture in a small box: the panels, or the grid of a home without them", () => {
    const shown = (facts: Fact[]) =>
      layoutDay({ w: 196, h: 156 }, { facts, bars: 24 }).facts.map((fact) => fact.key);
    expect(shown(ALL)).toEqual(["sun"]);
    expect(shown(["cell", "buy"])).toEqual(["buy"]);
  });
});

describe("shapesOf", () => {
  const rect = { slot: 0, x: 10, y: 20, w: 8, h: 30, r: 3 };

  test("every colour is one shape, however many bars wear it", () => {
    const shapes = shapesOf([
      { ...rect, part: "sun" },
      { ...rect, part: "grid", y: 4 },
      { ...rect, part: "sun", x: 30 },
    ]);
    expect(shapes.map(({ part }) => part)).toEqual(["sun", "grid"]);
    expect(shapes[0]?.d.match(/M/g)).toHaveLength(2);
  });

  test("a bar is a rounded box, and the thinnest still two px high", () => {
    const [shape] = shapesOf([{ ...rect, part: "sun", h: 0.5 }]);
    expect(shape?.d).toBe(
      "M11 20h6a1 1 0 0 1 1 1v0a1 1 0 0 1 -1 1h-6a1 1 0 0 1 -1 -1v0a1 1 0 0 1 1 -1z",
    );
  });
});

describe("barsOf", () => {
  const area = { x0: 0, x1: 100, base: 200, tall: 100 };

  test("stacks sun, battery and bought under what was spare, the highest hour filling the room", () => {
    const { rects } = barsOf([slot({ sun: 1, cell: 1, buy: 1, spare: 1 }), slot({ buy: 2 })], area);
    expect(rects.filter((r) => r.slot === 0).map((r) => [r.part, r.y])).toEqual([
      ["sun", 175],
      ["cell", 150],
      ["grid", 125],
      ["spare", 100],
    ]);
    expect(rects.filter((r) => r.slot === 1).map((r) => [r.part, r.y])).toEqual([["grid", 150]]);
  });

  test("an hour with nothing to draw is a stub, and a day with nothing is a row of them", () => {
    const { rects } = barsOf([slot(), slot({ at: "now" }), slot({ at: "later" })], area);
    expect(rects.map((r) => r.part)).toEqual(["none", "none", "none"]);
    for (const rect of rects) {
      for (const value of [rect.x, rect.y, rect.w, rect.h, rect.r]) {
        expect(Number.isFinite(value)).toBe(true);
      }
    }
  });

  test("an hour with a little power is a stub in its colour, one with a trace is empty", () => {
    const drawn = (little: Partial<Slot>) => {
      const { rects } = barsOf([slot({ sun: 8 }), slot(little)], area);
      return rects.filter((rect) => rect.slot === 1);
    };
    expect(drawn({ buy: 0.12, cell: 0.05 })).toMatchObject([{ part: "grid", y: 197, h: 3 }]);
    expect(drawn({ cell: 0.15, spare: 0.1 })).toMatchObject([{ part: "cell", y: 197, h: 3 }]);
    expect(drawn({ buy: 0.01 })).toMatchObject([{ part: "none" }]);
  });

  test("the words for spare power stand on the highest pale bar, from 0.4 kWh and clear of the edges", () => {
    const at = (spares: number[]) =>
      barsOf(
        spares.map((spare) => slot({ sun: 1, spare })),
        area,
      ).spare;
    expect(at([0, 0.5, 1, 0])).toEqual({ x: 62.5, y: 100 });
    expect(at([0, 0.3, 0.2, 0])).toBeUndefined();
    expect(at([1, 0, 0, 0])).toBeUndefined();
  });

  test("the words for spare power never stand on a taller bar beside them", () => {
    const hours = (all: Partial<Slot>[]) => barsOf(all.map(slot), { ...area, x1: 240 }).spare;
    const idle = Array.from({ length: 10 }, () => ({}));
    const tall = { sun: 3, cell: 2 };
    expect(hours([...idle, tall, { sun: 2, spare: 1 }, ...idle])).toBeUndefined();
    expect(hours([...idle, tall, { sun: 5, spare: 1 }, ...idle])?.y).toBe(100);
    const later = hours([...idle, tall, { spare: 2 }, {}, {}, {}, {}, {}, { spare: 1 }, ...idle]);
    expect(later?.x).toBeCloseTo((17.5 / 28) * 240, 5);
  });
});
