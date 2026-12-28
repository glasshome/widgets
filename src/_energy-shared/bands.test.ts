import { describe, expect, it } from "bun:test";
import { curl, glide, type Line, markIn, marksOn, pack, strip, walk } from "./bands";

/** The strip's points back in px: its first half runs along one edge, its second half back along the other. */
function edges(line: Line, width: number, box = { x: -50, y: -50, w: 400, h: 400 }) {
  const points = [...strip(line, width, box).matchAll(/(-?[\d.]+)% (-?[\d.]+)%/g)].map(
    ([, x, y]) => [box.x + (Number(x) / 100) * box.w, box.y + (Number(y) / 100) * box.h] as const,
  );
  const half = points.length / 2;
  return {
    count: points.length,
    pairs: points.slice(0, half).map((p, i) => [p, points[points.length - 1 - i] ?? p]),
  };
}

type Place = Line["points"][number] | undefined;
const between = (a: Place, b: Place) =>
  [(a?.[0] ?? 0) - (b?.[0] ?? 0), (a?.[1] ?? 0) - (b?.[1] ?? 0)] as const;
const apart = (a: Place, b: Place) => Math.hypot(...between(a, b));

const ends = (points: Line["points"]) => points[points.length - 1]?.map(Math.round);

describe("pack", () => {
  it("sets bands side by side around the middle; an absent one takes no room", () => {
    expect(pack(100, 4, [10, 0, 20])).toEqual([88, 97, 107]);
  });

  it("packs nothing into nothing", () => {
    expect(pack(50, 4, [])).toEqual([]);
  });
});

describe("a band's line", () => {
  it("runs level out of its source and level into the house", () => {
    const { points, d } = glide([0, 10], [100, 50], 12);
    expect(points).toHaveLength(24);
    expect(points[0]).toEqual([0, 10]);
    expect(ends(points)).toEqual([100, 50]);
    expect(points[1]?.[1]).toBeCloseTo(10, 0);
    expect(d).toBe("M0 10H12C56 10 56 50 100 50");
  });

  it("curls out past both ends and comes back", () => {
    const { points } = curl([20, 10], [20, 100], 40);
    expect(Math.max(...points.map(([x]) => x))).toBeGreaterThan(40);
    expect(ends(points)).toEqual([20, 100]);
  });
});

describe("strip", () => {
  it.each([
    ["a gentle band", glide([0, 10], [100, 50], 12)],
    ["a steep band", glide([0, 0], [60, 200], 0)],
    ["a curl", curl([20, 10], [20, 100], 40)],
  ])("keeps %s as wide everywhere as its power says", (_, line) => {
    const { count, pairs } = edges(line, 8);
    expect(count).toBe(48);
    for (const [a, b] of pairs) expect(apart(a, b)).toBeCloseTo(8, 1);
  });

  it("lies across the curve, so a steep band does not thin out", () => {
    const line = glide([0, 0], [60, 200], 0);
    const { pairs } = edges(line, 8);
    const [a, b] = pairs[12] ?? [];
    const along = between(line.points[13], line.points[11]);
    const across = between(a, b);
    const cosine =
      (along[0] * across[0] + along[1] * across[1]) /
      (Math.hypot(...along) * Math.hypot(...across));
    expect(Math.abs(cosine)).toBeLessThan(0.02);
  });

  it("has no width where the line is broken, so nothing joins its parts", () => {
    const line = glide([0, 10], [100, 50], 12);
    const { pairs } = edges({ ...line, breaks: new Set([4, 5]) }, 8);
    const wide = pairs.map(([a, b]) => Math.round(apart(a, b)));
    expect(wide.slice(3, 7)).toEqual([8, 0, 0, 8]);
  });
});

describe("walk", () => {
  const turns = (steps: readonly string[]) =>
    steps.map((step) => Number(/rotate\((-?[\d.]+)deg\)/.exec(step)?.[1]));

  it("starts where the band starts and ends where it ends", () => {
    const steps = walk(glide([0, 10], [100, 50], 12));
    expect(steps).toHaveLength(13);
    expect(steps[0]).toBe("translate(0px, 10px) rotate(0deg)");
    expect(steps[12]).toStartWith("translate(100px, 50px)");
  });

  it("points forward all the way round a curl, without spinning back", () => {
    for (const [from, to] of [
      [10, 200],
      [200, 10],
    ] as const) {
      const all = turns(walk(curl([20, from], [20, to], 60)));
      const sign = Math.sign(to - from);
      expect(all[6]).toBeCloseTo(90 * sign, 0);
      for (const [i, turn] of all.entries()) {
        expect(sign * (turn - (all[i - 1] ?? turn))).toBeGreaterThanOrEqual(0);
      }
      expect(Math.abs(all[12] ?? 0)).toBeGreaterThan(150);
    }
  });
});

describe("marks", () => {
  it("a longer band carries more of them, at least one and never more than four", () => {
    const on = (length: number) => marksOn(glide([0, 0], [length, 0], 0));
    expect([20, 150, 2000].map(on)).toEqual([1, 3, 4]);
  });

  it("a chevron fits across its band, and a band too thin for one gets a streak", () => {
    expect([3, 8, 9, 40].map((width) => markIn(width).kind)).toEqual([
      "streak",
      "streak",
      "chevron",
      "chevron",
    ]);
    for (const width of [3, 8, 9, 20, 40, 58]) expect(markIn(width).h).toBeLessThan(width * 0.75);
  });
});
