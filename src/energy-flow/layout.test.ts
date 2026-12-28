import { describe, expect, test } from "bun:test";
import { languageTools } from "@glasshome/widget-sdk/testing/tools";
import { language } from "../../tests/catalog";
import type { HomeNow, Source, Use } from "./home";
import { type At, type FlowPlan, layoutFlow, type Spot, tierOf } from "./layout";

const tools = languageTools(language("energy-flow", "en"));

const source = (
  id: string,
  part: Source["part"],
  inW: number,
  more: Partial<Source> = {},
): Source => ({
  id,
  part,
  name: { sun: "Solar", grid: "Grid", cell: "Battery", other: "Wind turbine" }[part],
  icon: "mdi:wind-turbine",
  inW,
  outW: 0,
  missing: false,
  on: inW > 0 || (more.outW ?? 0) > 0,
  ...more,
});
const use = (id: string, watts: number, icon = "mdi:car-electric"): Use => ({
  id,
  name: id,
  icon,
  watts,
  missing: false,
  on: watts > 0,
});
const homeOf = (sources: Source[], uses: Use[]): HomeNow => ({
  sources,
  uses,
  watts: sources.reduce((all, s) => all + s.inW - s.outW, 0),
  clean: 50,
});

const SUN = source("sun", "sun", 3400);
const GRID = source("grid", "grid", 900);
const CELL = source("cell", "cell", 1500, { level: 84 });
const FIVE = [
  use("Car", 2800),
  use("Heat pump", 1400, "mdi:heat-pump"),
  use("Hot water", 1100, "mdi:water-boiler"),
  use("Everything else", 430, "mdi:home-lightning-bolt-outline"),
  use("Fridge", 0, "mdi:fridge"),
];
const HOMES: Record<string, HomeNow> = {
  "one source": homeOf([GRID], []),
  "three sources": homeOf([SUN, GRID, CELL], []),
  "four nodes": homeOf([SUN, GRID, CELL], [use("Everything else", 5800, "mdi:home")]),
  "a wind turbine too": homeOf([SUN, GRID, CELL, source("wind", "other", 200)], FIVE.slice(0, 2)),
  "twelve nodes": homeOf(
    [
      source("garage", "sun", 1200, { name: "Garage solar" }),
      source("roof", "sun", 3400, { name: "Roof solar" }),
      GRID,
      CELL,
      source("cell-2", "cell", 0, { name: "Garage battery", level: 40 }),
    ],
    [...FIVE, use("Oven", 650, "mdi:stove"), use("Washer", 420, "mdi:washing-machine")],
  ),
  "sun to spare": homeOf(
    [
      source("sun", "sun", 6200),
      source("grid", "grid", 0, { outW: 2100 }),
      source("cell", "cell", 0, { outW: 1500, level: 61 }),
    ],
    FIVE,
  ),
};
const BOXES: [number, number][] = [
  [150, 70],
  [196, 70],
  [370, 70],
  [408, 70],
  [150, 156],
  [196, 156],
  [370, 156],
  [302, 156],
  [343, 156],
  [373, 156],
  [302, 242],
  [323, 328],
  [343, 328],
  [360, 328],
  [373, 242],
  [373, 328],
  [373, 500],
  [196, 328],
  [408, 156],
  [408, 242],
  [408, 328],
  [408, 500],
  [500, 200],
  [620, 156],
  [620, 328],
  [832, 156],
  [832, 242],
  [832, 500],
  [832, 672],
  [1500, 672],
  [196, 672],
];

interface Edges {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
const edges = ({ x, y, w, h }: At): Edges => ({
  left: x - w / 2,
  right: x + w / 2,
  top: y - h / 2,
  bottom: y + h / 2,
});
const meet = (a: Edges, b: Edges) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const plan = (home: HomeNow, w: number, h: number) => layoutFlow(home, { w, h }, tools);
const spotsOf = (p: FlowPlan) => [...p.sources, ...p.uses, ...(p.more ? [p.more.spot] : [])];

function captionOf(p: FlowPlan, id: string): string {
  const lines = p.sources.find((s) => s.id === id)?.said.lines;
  if (lines) return lines.reduce((long, line) => (line.length > long.length ? line : long), "");
  return p.home.uses.find((u) => u.id === id)?.name ?? "7 more";
}

function wordsOf(p: FlowPlan, { id, words }: Spot): Edges {
  const [letter, row, line] = p.textSize === "m" ? [7.4, 24, 17] : [6.4, 17, 14];
  const high = row + line * (p.sources.find((s) => s.id === id)?.said.lines.length ?? 1);
  const wide = Math.min(captionOf(p, id).length * letter * p.scale, words.room);
  const [left, right] =
    words.side === "left" ? [words.x, words.x + wide] : [words.x - wide, words.x];
  const half = (high * p.scale) / 2;
  return { left, right, top: words.y - half, bottom: words.y + half };
}

const usesOf = (p: FlowPlan) => [...p.uses, ...(p.more ? [p.more.spot] : [])];

/** What the words of a row cover: a number's usual width, or their longest line. */
function inkOf(p: FlowPlan, { id, words }: Spot): Edges {
  const said = p.sources.find((s) => s.id === id)?.said.lines ?? [captionOf(p, id)];
  const letters = Math.max(...said.map((line) => line.length));
  const [number, letter] = p.textSize === "m" ? [60, 6.2] : [42, 5.5];
  const wide = Math.min(Math.max(number, letters * letter) * p.scale, words.room);
  const [left, right] =
    words.side === "left" ? [words.x, words.x + wide] : [words.x - wide, words.x];
  return { left, right, top: words.y, bottom: words.y };
}

describe("the size picks the shape", () => {
  test("by pixels", () => {
    expect(tierOf(408, 70)).toBe("line");
    expect(tierOf(196, 156)).toBe("small");
    expect(tierOf(359, 500)).toBe("small");
    expect(tierOf(360, 500)).toBe("stack");
    expect(tierOf(289, 156)).toBe("small");
    expect(tierOf(290, 156)).toBe("stack");
    expect(tierOf(832, 199)).toBe("stack");
    expect(tierOf(500, 200)).toBe("wide");
  });
});

describe.each(Object.entries(HOMES))("a home with %s", (_, home) => {
  describe.each(BOXES)("at %ix%i", (w, h) => {
    const p = plan(home, w, h);

    test("keeps every picture, word and band end inside", () => {
      const parts = [p.house, ...spotsOf(p).map((s) => s.at)].map(edges);
      for (const part of [...parts, ...spotsOf(p).map((s) => wordsOf(p, s))]) {
        expect(part.left).toBeGreaterThanOrEqual(0);
        expect(part.right).toBeLessThanOrEqual(w);
        expect(part.top).toBeGreaterThanOrEqual(0);
        expect(part.bottom).toBeLessThanOrEqual(h);
      }
      for (const [x, y] of p.bands.flatMap((band) => band.line.points)) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(w);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(h);
      }
    });

    test("lets no words touch other words, the house or another's picture", () => {
      const spots = spotsOf(p);
      for (const [i, spot] of spots.entries()) {
        const words = wordsOf(p, spot);
        expect(meet(words, edges(p.house))).toBe(false);
        for (const other of spots) expect(meet(words, edges(other.at))).toBe(false);
        for (const other of spots.slice(i + 1)) {
          expect(meet(words, wordsOf(p, other))).toBe(false);
          expect(meet(edges(spot.at), edges(other.at))).toBe(false);
        }
      }
    });

    test("leaves every number its room", () => {
      const least = (p.textSize === "m" ? 62 : 42) * p.scale;
      for (const { words } of spotsOf(p)) expect(words.room).toBeGreaterThanOrEqual(least);
    });

    test("counts every use once, or shows the widest alone", () => {
      if (p.uses.length === 0 && !p.more) return;
      if (p.uses.length === 1 && !p.more) {
        expect(p.uses[0]?.id).toBe(home.uses[0]?.id);
        return;
      }
      const shown = p.uses.map((spot) => home.uses.find((u) => u.id === spot.id)?.watts ?? 0);
      const all = home.uses.reduce((sum, u) => sum + u.watts, 0);
      expect(shown.reduce((sum, watts) => sum + watts, 0) + (p.more?.watts ?? 0)).toBe(all);
      expect(p.uses.length + (p.more?.ids.length ?? 0)).toBe(home.uses.length);
    });
  });
});

describe("where the parts sit", () => {
  const rows = (p: FlowPlan) => p.sources.map((s) => Math.round(s.at.y));
  const named = (key: string) => HOMES[key] ?? homeOf([], []);

  test("three sources at 4x4 sit on the drawing's rows", () => {
    expect(rows(plan(named("three sources"), 408, 328))).toEqual([58, 164, 270]);
  });

  test("a flat box is filled from edge to edge", () => {
    for (const w of [302, 343, 373, 408]) {
      const p = plan(named("three sources"), w, 156);
      const words = Math.min(...p.sources.map((s) => wordsOf(p, s).left));
      expect(words).toBeLessThan(w * 0.16);
      expect(w - edges(p.house).right).toBeLessThan(w * 0.08);
      expect(p.house.w).toBeGreaterThan(w * 0.32);
    }
  });

  test("stands as clear of the left edge as of the right, whatever it says", () => {
    const night = homeOf(
      [source("sun", "sun", 0, { resting: true }), { ...GRID, inW: 900 }, CELL],
      FIVE,
    );
    const homes = { ...HOMES, "the sun down": night };
    const sided = BOXES.filter(([w, h]) => w >= 290 && w <= 832 && h > 110);
    for (const [name, home] of Object.entries(homes)) {
      for (const [w, h] of sided) {
        const p = plan(home, w, h);
        const left = Math.min(...p.sources.map((s) => inkOf(p, s).left));
        const reach = Math.max(60, ...home.uses.map((u) => u.name.length * 6.2)) * p.scale;
        const right =
          w - Math.max(edges(p.house).right, ...usesOf(p).map((s) => s.words.x + reach));
        const apart = Math.abs(left - right);
        expect(`${name} ${w}x${h} ${Math.round(left)} ${Math.round(right)} ${apart <= 14}`).toBe(
          `${name} ${w}x${h} ${Math.round(left)} ${Math.round(right)} true`,
        );
      }
    }
  });

  test("stays where it is while the grid turns from buying to selling", () => {
    const at = (grid: Partial<Source>) =>
      plan(homeOf([SUN, { ...GRID, ...grid }, CELL], FIVE), 408, 328).sources.map((s) => s.at.x);
    expect(at({ inW: 0, outW: 900 })).toEqual(at({ inW: 900, outW: 0 }));
  });

  test("stays where it is while a battery's reading ticks", () => {
    for (const locale of ["en", "de", "fr"] as const) {
      const words = languageTools(language("energy-flow", locale));
      const at = (cell: Partial<Source>) =>
        layoutFlow(homeOf([SUN, GRID, { ...CELL, ...cell }], FIVE), { w: 408, h: 328 }, words)
          .sources[0]?.at.x;
      expect(at({ inW: 980 })).toBe(at({ inW: 1040 }));
      expect(at({ inW: 0, outW: 980 })).toBe(at({ inW: 0, outW: 1040 }));
    }
    const at = (cell: Partial<Source>) =>
      plan(homeOf([SUN, GRID, { ...CELL, ...cell }], FIVE), 408, 328).sources[0]?.at.x;
    expect(at({ inW: 1500 })).toBe(at({ inW: 0, outW: 1500 }));
  });

  test("a device's name is whole at 500 wide", () => {
    const p = plan(homeOf([SUN, GRID, CELL], [use("Everything else", 2400)]), 500, 328);
    expect(p.uses[0]?.words.room).toBeGreaterThanOrEqual(96);
  });

  test("a phone shows the devices beside the sources, as a tablet does", () => {
    const phone = plan(named("sun to spare"), 373, 328);
    const tablet = plan(named("sun to spare"), 408, 328);
    expect(phone.uses.map((s) => s.id)).toEqual(tablet.uses.map((s) => s.id));
  });

  test("the last row stands as clear of the bottom edge as the words do of the sides", () => {
    for (const [w, h] of BOXES.filter(([, high]) => high >= 200)) {
      const p = plan(named("twelve nodes"), w, h);
      const last = Math.max(...spotsOf(p).map((s) => wordsOf(p, s).bottom));
      expect(`${w}x${h} ${h - last >= 10}`).toBe(`${w}x${h} true`);
    }
  });

  test("a wide widget with air around the drawing draws every picture larger", () => {
    const [flat, high] = [328, 500].map((h) => plan(named("four nodes"), 832, h));
    const widths = (p?: FlowPlan) =>
      p ? [p.house.w, ...[...p.sources, ...p.uses].map((s) => s.at.w)] : [];
    const larger = widths(high).map((w, i) => w / (widths(flat)[i] ?? 0));
    expect(larger).toHaveLength(5);
    for (const by of larger) expect(by).toBeGreaterThan(1.1);
  });

  test("a tall pylon never makes the solar panels beside it small", () => {
    const [sun, grid] = plan(named("three sources"), 408, 156).sources;
    expect(sun?.at.w).toBeGreaterThan(grid?.at.h ?? 0);
  });

  test("a home without a battery leaves no gap", () => {
    expect(rows(plan(homeOf([SUN, GRID], FIVE), 408, 328))).toEqual([90, 238]);
  });

  test("a big box draws both roofs, a small one adds them up", () => {
    const big = plan(named("twelve nodes"), 832, 500);
    expect(big.sources.map((s) => s.id)).toEqual(["garage", "roof", "grid", "cell", "cell-2"]);
    expect(plan(named("twelve nodes"), 408, 328).sources.map((s) => s.id)).toEqual([
      "sun",
      "grid",
      "cell",
    ]);
  });

  test("sources stand in one order, whatever order they were set up in", () => {
    const p = plan(homeOf([CELL, GRID, SUN], []), 620, 328);
    expect(p.sources.map((s) => s.id)).toEqual(["sun", "grid", "cell"]);
  });

  test("a fourth kind of source steps back where three fit, the smallest first", () => {
    const p = plan(named("a wind turbine too"), 408, 328);
    expect(p.sources.map((s) => s.id)).toEqual(["sun", "grid", "cell"]);
    expect(p.bands.map((band) => band.id)).not.toContain("wind-home");
    expect(plan(named("a wind turbine too"), 832, 500).sources).toHaveLength(4);
  });

  test("a source without a reading never steps back", () => {
    const lost = source("wind", "other", 0, { missing: true });
    const p = plan(homeOf([SUN, GRID, CELL, lost], []), 408, 328);
    expect(p.sources.map((s) => s.id)).toEqual(["sun", "cell", "wind"]);
  });

  test("a single row goes to the widest use", () => {
    const p = plan(homeOf([SUN, GRID, CELL], FIVE), 408, 242);
    expect(p.uses.map((s) => s.id)).toEqual([FIVE[0]?.id]);
    expect(p.more).toBeUndefined();
  });

  test("the last row adds up what has no row, and keeps its two pictures inside it", () => {
    const tall = FIVE.map((use) => ({ ...use, icon: "mdi:fridge" }));
    const p = plan(
      homeOf([SUN, GRID, CELL], [...tall, ...tall.map((u) => ({ ...u, id: `${u.id}-2` }))]),
      620,
      328,
    );
    expect(p.more?.pictures).toHaveLength(2);
    const row = edges(p.more?.spot.at ?? { x: 0, y: 0, w: 0, h: 0 });
    for (const { at } of p.more?.pictures ?? []) {
      const own = edges(at);
      expect(own.left).toBeGreaterThanOrEqual(row.left);
      expect(own.right).toBeLessThanOrEqual(row.right);
      expect(own.top).toBeGreaterThanOrEqual(row.top);
      expect(own.bottom).toBeLessThanOrEqual(row.bottom);
    }
  });

  test("buying and selling at once is one number where rows are close", () => {
    const both = homeOf([SUN, { ...GRID, inW: 900, outW: 300 }, CELL], []);
    const gridAt = (h: number) => plan(both, 408, h).home.sources.find((s) => s.id === "grid");
    expect(gridAt(156)).toMatchObject({ inW: 600, outW: 0 });
    expect(gridAt(328)).toMatchObject({ inW: 900, outW: 300 });
  });

  test("a small battery has room for the word Charging", () => {
    const cell = plan(homeOf([SUN, GRID, CELL], []), 196, 156).sources.find((s) => s.id === "cell");
    expect(cell?.words.room).toBeGreaterThanOrEqual(52);
  });

  test("a small box shows no devices, a tall one lists them", () => {
    const small = plan(named("sun to spare"), 196, 156);
    expect(small.uses).toHaveLength(0);
    expect(small.more).toBeUndefined();
    expect(plan(named("sun to spare"), 153, 156).uses).toHaveLength(0);
    expect(plan(named("sun to spare"), 323, 328).uses.length).toBeGreaterThan(0);
    expect(plan(named("sun to spare"), 196, 328).uses.length).toBeGreaterThan(1);
  });

  test("a short line has no rows, only a bar beside the house", () => {
    const p = plan(named("twelve nodes"), 196, 70);
    expect(p.sources).toHaveLength(0);
    expect(p.bands).toHaveLength(0);
  });

  test("a long line says what every source gives, over a bar that reaches the house", () => {
    for (const w of [373, 408, 832, 1500]) {
      const p = plan(named("three sources"), w, 70);
      expect(p.sources.map((s) => s.id)).toEqual(["sun", "grid", "cell"]);
      const end = (p.bar?.x ?? 0) + (p.bar?.w ?? 0);
      expect(p.house.x - p.house.w / 2 - end).toBeLessThanOrEqual(12);
      for (const { words } of p.sources) expect(words.room).toBeGreaterThanOrEqual(50);
    }
    const pictured = (w: number) =>
      plan(named("three sources"), w, 70).sources.every((s) => s.at.w > 0);
    expect([pictured(373), pictured(408)]).toEqual([false, true]);
  });

  test("a very large box grows the type, up to a third", () => {
    expect(plan(named("twelve nodes"), 832, 500).scale).toBe(1);
    expect(plan(named("twelve nodes"), 1500, 672).scale).toBe(1.3);
  });
});

describe("the bands", () => {
  const widths = (p: FlowPlan) => Object.fromEntries(p.bands.map((b) => [b.id, b.width]));

  test("a band about as thick as the picture it runs to fades out behind it", () => {
    const endOf = (watts: number) => {
      const p = plan(homeOf([SUN, GRID, CELL], [use("Car", watts), use("Tv", 60)]), 832, 500);
      const band = p.bands.find((b) => b.id === "home-Car");
      return { band, high: p.uses[0]?.at.h ?? 0 };
    };
    const thick = endOf(5700);
    expect(thick.band?.width).toBeGreaterThan(thick.high * 0.8);
    expect(thick.band?.open).toBe("into");
    const thin = endOf(900);
    expect(thin.band?.width).toBeLessThan(thin.high * 0.8);
    expect(thin.band?.open).toBeUndefined();
  });

  test("are as wide as their watts", () => {
    const at = widths(plan(homeOf([SUN, GRID, CELL], []), 408, 328));
    expect((at["sun-home"] ?? 0) / (at["cell-home"] ?? 1)).toBeCloseTo(3400 / 1500, 5);
    expect(at["sun-home"]).toBeGreaterThan(18);
  });

  test("a trickle stays visible", () => {
    const at = widths(plan(homeOf([SUN, source("grid", "grid", 12)], []), 408, 328));
    expect(at["grid-home"]).toBe(4);
  });

  test("the sun sells and charges before it feeds the house", () => {
    const p = plan(HOMES["sun to spare"] ?? homeOf([], []), 408, 328);
    expect(p.bands.map((b) => b.id)).toEqual(["sun-grid", "sun-cell", "sun-home"]);
    expect(p.bands[0]?.open).toBe("end");
  });

  test("a small box says one thing about the grid", () => {
    const p = plan(homeOf([SUN, source("grid", "grid", 900, { outW: 200 })], []), 196, 156);
    expect(p.home.sources.find((s) => s.id === "grid")).toMatchObject({ inW: 700, outW: 0 });
    expect(p.bands.map((b) => b.id)).toEqual(["sun-home", "grid-home"]);
  });

  test("none reaches a device that is idle", () => {
    const idle = { ...use("Router", 20), on: false };
    const { bands } = plan(homeOf([SUN], [use("Car", 2800), idle]), 832, 500);
    expect(bands.filter((b) => b.colour === "use").map((b) => b.id)).toEqual(["home-Car"]);
  });

  test("reach a device only where there is a column of them", () => {
    const wide = plan(homeOf([SUN, GRID], FIVE), 832, 500);
    expect(wide.bands.filter((b) => b.colour === "use").map((b) => b.id)).toEqual([
      "home-Car",
      "home-Heat pump",
      "home-Hot water",
      "home-Everything else",
    ]);
    const stack = plan(homeOf([SUN, GRID], FIVE), 408, 500);
    expect(stack.bands.some((b) => b.colour === "use")).toBe(false);
  });
});
