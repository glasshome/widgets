import { describe, expect, test } from "bun:test";
import { emsOf } from "../_energy-shared/ems";
import { fitted, type GridPlan, gridPlan, type Tower } from "./wires";

const BOXES = [
  [150, 70],
  [196, 70],
  [360, 70],
  [370, 70],
  [393, 70],
  [408, 70],
  [150, 156],
  [196, 156],
  [196, 328],
  [302, 156],
  [302, 242],
  [408, 156],
  [408, 242],
  [408, 328],
  [408, 500],
  [514, 156],
  [514, 242],
  [620, 156],
  [620, 328],
  [620, 500],
  [832, 156],
  [832, 242],
  [832, 328],
  [832, 500],
  [1280, 760],
] as const;

const lit = (clean: number) =>
  gridPlan({ w: 408, h: 328 }, clean).wires.filter((wire) => wire.lit).length;

interface Edges {
  l: number;
  r: number;
  t: number;
  b: number;
}

/** A tower is a thin mast down to its first arm, and as wide as its picture from the second. */
function edgesOf({ x, y, h }: Tower): Edges[] {
  const [half, top, bottom] = [(h * 316) / 640 / 2, y - h / 2, y + h / 2];
  const [first, second] = [top + h * 0.12, top + h * 0.3];
  const arm = half * 0.66;
  return [
    { l: x - h * 0.05, r: x + h * 0.05, t: top, b: first },
    { l: x - arm, r: x + arm, t: first, b: second },
    { l: x - half, r: x + half, t: second, b: bottom },
  ];
}

function textsOf({ head, facts }: GridPlan): Edges[] {
  return [
    { l: head.x, r: head.x + head.room, t: head.y - head.high / 2, b: head.y + head.high / 2 },
    ...facts.map(({ x, y, room, high }) => ({
      l: x,
      r: x + room,
      t: y - high / 2,
      b: y + high / 2,
    })),
  ];
}
const apart = (a: Edges, b: Edges) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;

describe("gridPlan", () => {
  test("lights as many of the six wires as the power is clean", () => {
    expect([69, 52, 19, 0, 100].map(lit)).toEqual([4, 3, 1, 0, 6]);
    expect(gridPlan({ w: 408, h: 328 }, 69).wires).toHaveLength(6);
  });

  test("a bigger box shows the towers further down the line", () => {
    const depths = (w: number, h: number) => gridPlan({ w, h }, 50).towers.map((t) => t.depth);
    expect(depths(196, 156)).toEqual(["near"]);
    expect(depths(408, 328)).toEqual(["near"]);
    expect(depths(620, 328)).toEqual(["far", "near"]);
    expect(depths(832, 500)).toEqual(["farther", "far", "near"]);
  });

  test("every wire comes in from the left edge and leaves over the right one", () => {
    for (const [w, h] of BOXES) {
      for (const { line } of gridPlan({ w, h }, 50).wires) {
        expect(line.points[0]?.[0] ?? 0).toBeLessThan(0);
        expect(line.points.at(-1)?.[0] ?? 0).toBeGreaterThan(w);
      }
    }
  });

  test("text stays in the box, off the towers and off other text", () => {
    for (const [w, h] of BOXES) {
      const plan = gridPlan({ w, h }, 50);
      const texts = textsOf(plan);
      const towers = plan.towers.flatMap(edgesOf);
      for (const [i, text] of texts.entries()) {
        const name = `${w}x${h} text ${i}`;
        const inside = text.l >= 8 && text.t >= 0 && text.r <= w - 8 && text.b <= h;
        expect(`${name} ${inside ? "in" : JSON.stringify(text)}`).toBe(`${name} in`);
        for (const [n, other] of [...towers, ...texts.slice(i + 1)].entries()) {
          expect(`${name} ${apart(text, other) ? "beside" : "over"} ${n}`).toBe(
            `${name} beside ${n}`,
          );
        }
      }
    }
  });

  test("the second fact always has room for a price", () => {
    for (const [w, h] of BOXES) {
      const [, second] = gridPlan({ w, h }, 50).facts;
      if (second) expect(`${w}x${h} ${second.room >= 40}`).toBe(`${w}x${h} true`);
    }
  });

  test("two columns on a phone still hold the price", () => {
    const { facts } = gridPlan({ w: 178, h: 156 }, 50);
    expect(facts).toHaveLength(2);
    const line = 11.5;
    expect(facts[0]?.room).toBeGreaterThanOrEqual(emsOf("Propre") * line);
    for (const text of ["Per kWh", "Pro kWh", "Par kWh", "Por kWh"])
      expect(facts[1]?.room).toBeGreaterThanOrEqual(emsOf(text) * line + 2);
  });

  test("a line four columns wide holds the whole reason beside both facts", () => {
    const { head, facts } = gridPlan({ w: 408, h: 70 }, 50);
    expect(head.room).toBeGreaterThanOrEqual(182);
    expect(facts).toHaveLength(2);
    expect(facts.every(({ room }) => room >= 40)).toBe(true);
  });

  test("from two rows up no wire runs through a text", () => {
    const crossed = BOXES.filter((box) => box[1] > 110).flatMap(([w, h]) => {
      const plan = gridPlan({ w, h }, 50);
      return textsOf(plan).flatMap((text, i) =>
        plan.wires.some(({ line }) =>
          line.points.some(
            ([x, y]) =>
              x > Math.max(text.l, plan.fade ?? 0) && x < text.r && y > text.t && y < text.b,
          ),
        )
          ? `${w}x${h} text ${i}`
          : [],
      );
    });
    expect(crossed).toEqual([]);
  });

  test("the towers stand in the box and apart", () => {
    for (const [w, h] of BOXES) {
      const { towers } = gridPlan({ w, h }, 50);
      for (const [i, tower] of towers.entries()) {
        const half = (tower.h * 316) / 640 / 2;
        expect(tower.x + half).toBeLessThanOrEqual(w);
        expect(tower.y - tower.h / 2).toBeGreaterThanOrEqual(0);
        expect(tower.y + tower.h / 2).toBeLessThanOrEqual(h);
        const next = towers[i + 1];
        if (next) expect(tower.x + half).toBeLessThan(next.x - (next.h * 316) / 640 / 2);
      }
    }
  });
});

describe("fitted", () => {
  test("the long verdict where there is room, the short one before a smaller size", () => {
    const wait = ["Wait if you can", "Wait a bit"];
    expect(fitted(wait, 300, "home")).toEqual({ text: "Wait if you can", size: "home" });
    expect(fitted(wait, 160, "home-m")).toEqual({ text: "Wait a bit", size: "home-m" });
    expect(fitted(wait, 100, "home-s")).toEqual({ text: "Wait a bit", size: "home-xs" });
  });

  test("a text of broad letters takes more room than one of thin ones", () => {
    expect(fitted(["Buen momento"], 145, "home-s").size).toBe("home-xs");
    expect(fitted(["Will fit still"], 145, "home-s").size).toBe("home-s");
  });

  test("a verdict too long for every size takes the smallest", () => {
    expect(fitted(["Besser noch ein wenig warten"], 90, "home-m").size).toBe("home-xs");
  });
});
