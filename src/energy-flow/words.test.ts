import { describe, expect, test } from "bun:test";
import { languageTools } from "@glasshome/widget-sdk/testing/tools";
import { language } from "../../tests/catalog";
import type { HomeNow, Source, Use } from "./home";
import { deviceWords, homeWords, lineWords, moreWords, sourceWords } from "./words";

const tools = languageTools(language("energy-flow", "en"));
const de = languageTools(language("energy-flow", "de"));

const NAMES = { sun: "Solar", grid: "Grid", cell: "Battery", other: "Wind turbine" };
const source = (part: Source["part"], more: Partial<Source> = {}): Source => ({
  id: part,
  part,
  name: NAMES[part],
  type: "other",
  icon: "",
  inW: 0,
  outW: 0,
  missing: false,
  on: (more.inW ?? 0) + (more.outW ?? 0) > 50,
  ...more,
});
const homeOf = (sources: Source[], more: Partial<HomeNow> = {}): HomeNow => ({
  sources,
  uses: [],
  watts: 5800,
  ...more,
});

const LARGE = { tier: "stack", clean: 50, room: 121 } as const;
const SMALL = { tier: "small", clean: 50, room: 49 } as const;
const WIDE = { tier: "wide", clean: 50, room: 138 } as const;

describe("a source on the face", () => {
  test("solar reads its power over its name", () => {
    expect(sourceWords(tools, source("sun", { inW: 2200 }), LARGE)).toEqual({
      value: "2.2",
      unit: "kW",
      lines: ["Solar"],
    });
  });

  test("solar at night says when it is back, its name where that is too long", () => {
    const night = source("sun", { resting: true });
    expect(sourceWords(tools, night, LARGE)).toEqual({
      value: "0",
      unit: "W",
      lines: ["Back at sunrise"],
    });
    expect(sourceWords(tools, night, SMALL).lines).toEqual(["Solar"]);
  });

  test("a narrow column gets the short words, whole", () => {
    const narrow = { ...LARGE, room: 72 };
    expect(sourceWords(tools, source("sun", { resting: true }), narrow).lines).toEqual(["Solar"]);
    expect(sourceWords(tools, source("cell", { inW: 1500, level: 84 }), narrow)).toEqual(
      sourceWords(tools, source("cell", { inW: 1500, level: 84 }), SMALL),
    );
    const buying = source("grid", { inW: 1200 });
    expect(sourceWords(tools, buying, { ...LARGE, room: 62 }).lines).toEqual(["Buying"]);
  });

  test("a silent sensor reads ?, and says what is missing where there is room", () => {
    const lost = source("sun", { missing: true });
    expect(sourceWords(tools, lost, LARGE)).toEqual({ value: "?", lines: ["Solar, no reading"] });
    expect(sourceWords(tools, lost, SMALL)).toEqual({ value: "?", lines: ["Solar"] });
  });

  test("the grid says which way the power goes, and how clean it is", () => {
    const buying = source("grid", { inW: 662 });
    expect(sourceWords(tools, buying, LARGE)).toEqual({
      value: "662",
      unit: "W",
      lines: ["Buying", "50% clean"],
    });
    expect(sourceWords(tools, buying, { ...LARGE, clean: undefined }).lines).toEqual(["Buying"]);
    expect(sourceWords(tools, buying, SMALL).lines).toEqual(["Buying"]);
    expect(sourceWords(tools, source("grid", { outW: 2100 }), LARGE)).toEqual({
      value: "2.1",
      unit: "kW",
      lines: ["Selling"],
    });
    expect(sourceWords(tools, source("grid"), LARGE)).toEqual({
      value: "0",
      unit: "W",
      lines: ["Grid"],
    });
  });

  test("a grid that buys and sells at once says both", () => {
    expect(sourceWords(tools, source("grid", { inW: 662, outW: 311 }), LARGE)).toEqual({
      value: "662",
      unit: "W",
      lines: ["Buying", "50% clean", "Selling 311 W"],
    });
  });

  test("a battery leads with its charge and says what it does", () => {
    const giving = source("cell", { inW: 1500, level: 84 });
    expect(sourceWords(tools, giving, LARGE)).toEqual({ value: "84%", lines: ["1.5 kW out"] });
    expect(sourceWords(tools, giving, WIDE).lines).toEqual(["Battery, 1.5 kW out"]);
    expect(sourceWords(tools, source("cell", { outW: 1500, level: 61 }), LARGE).lines).toEqual([
      "1.5 kW in",
    ]);
    expect(sourceWords(tools, source("cell", { level: 10 }), LARGE)).toEqual({
      value: "10%",
      lines: ["Battery"],
    });
  });

  test("a small battery reads its power while it gives, else its charge", () => {
    expect(sourceWords(tools, source("cell", { inW: 1500, level: 84 }), SMALL)).toEqual({
      value: "1.5",
      unit: "kW",
      lines: ["Battery"],
    });
    expect(sourceWords(tools, source("cell", { outW: 1500, level: 61 }), SMALL)).toEqual({
      value: "61%",
      lines: ["Charging"],
    });
    expect(sourceWords(tools, source("cell", { level: 84 }), SMALL)).toEqual({
      value: "84%",
      lines: ["Battery"],
    });
  });

  test("a battery with no level sensor leads with its power", () => {
    expect(sourceWords(tools, source("cell", { inW: 900 }), LARGE)).toEqual({
      value: "900",
      unit: "W",
      lines: ["Giving"],
    });
    expect(sourceWords(tools, source("cell", { outW: 900 }), LARGE).lines).toEqual(["Charging"]);
    expect(sourceWords(tools, source("cell"), LARGE)).toEqual({
      value: "0",
      unit: "W",
      lines: ["Battery"],
    });
  });

  test("another source reads its name, and Out while it takes power", () => {
    expect(sourceWords(tools, source("other", { inW: 700 }), LARGE).lines).toEqual([
      "Wind turbine",
    ]);
    expect(sourceWords(tools, source("other", { outW: 700 }), LARGE)).toEqual({
      value: "700",
      unit: "W",
      lines: ["Out"],
    });
  });

  test("German keeps its comma and its space before %", () => {
    const giving = source("cell", { inW: 1500, level: 84 });
    expect(sourceWords(de, giving, LARGE).value).toBe("84\u00a0%");
    expect(sourceWords(de, source("sun", { inW: 2200 }), LARGE).value).toBe("2,2");
  });
});

describe("the one line of a flat widget", () => {
  const line = (...sources: Source[]) => lineWords(tools, homeOf(sources));

  test("is about the grid first, then the battery", () => {
    expect(line(source("grid", { inW: 900 }), source("cell", { level: 71 }))).toBe("Buying 900 W");
    expect(line(source("grid", { inW: 200, outW: 2300 }))).toBe("Selling 2.1 kW");
    expect(line(source("grid"), source("cell", { level: 71 }))).toBe("Battery 71%");
    expect(line(source("grid"))).toBe("Grid 0 W");
    expect(line(source("sun", { inW: 900 }))).toBe("");
  });

  test("says when the grid has no reading", () => {
    expect(line(source("grid", { missing: true }), source("cell", { level: 71 }))).toBe("Grid ?");
  });
});

describe("uses and the house", () => {
  const car: Use = {
    id: "car",
    name: "Car",
    type: "car",
    icon: "mdi:car-electric",
    watts: 2800,
    missing: false,
    on: true,
  };

  test("a device reads its power over its name, with its charge", () => {
    expect(deviceWords(tools, car)).toEqual({ value: "2.8", unit: "kW", lines: ["Car"] });
    expect(deviceWords(tools, { ...car, level: 71 }).lines).toEqual(["Car, 71%"]);
    expect(deviceWords(tools, { ...car, missing: true })).toEqual({ value: "?", lines: ["Car"] });
  });

  test("the others add up", () => {
    expect(moreWords(tools, { ids: ["a", "b", "c"], watts: 730 })).toEqual({
      value: "730",
      unit: "W",
      lines: ["3 more"],
    });
  });

  test("the house carries the number, ? while it is unknown", () => {
    expect(homeWords(tools, homeOf([]))).toEqual({ value: "5.8", unit: "kW", lines: ["Home"] });
    expect(homeWords(tools, homeOf([], { watts: undefined }))).toEqual({
      value: "?",
      lines: ["Home"],
    });
  });
});
