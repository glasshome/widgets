import { describe, expect, test } from "bun:test";
import { languageTools } from "@glasshome/widget-sdk/testing/tools";
import { language } from "../../tests/catalog";
import { resolveFlow } from "./graph-adapter";
import { added, homeNow, lead, shares, type Source, sunIsDown } from "./home";
import type { BidirectionalNodeConfig, FlowNodeConfig, UseType } from "./node-model";

const tools = languageTools(language("energy-flow", "en"));

const solar = (id = "sun", more: Partial<FlowNodeConfig> = {}): FlowNodeConfig =>
  ({
    kind: "input",
    type: "solar",
    entities: [id],
    icon: "mdi:solar-power-variant",
    level: [],
    ...more,
  }) as FlowNodeConfig;

const both = (more: Partial<BidirectionalNodeConfig>): BidirectionalNodeConfig => ({
  kind: "bidirectional",
  type: "other",
  positive: [],
  negative: [],
  signed: [],
  signedOutbound: false,
  priced: false,
  level: [],
  ...more,
});
const grid = (more: Partial<BidirectionalNodeConfig> = {}) =>
  both({
    positive: ["buy"],
    negative: ["sell"],
    type: "grid",
    icon: "mdi:transmission-tower",
    ...more,
  });
const battery = (more: Partial<BidirectionalNodeConfig> = {}) =>
  both({
    positive: ["drain"],
    negative: ["charge"],
    type: "battery",
    icon: "mdi:battery-high",
    ...more,
  });

const use = (entity: string, type: UseType = "car", label?: string): FlowNodeConfig => ({
  kind: "output",
  type,
  entities: [entity],
  remainder: false,
  label,
  level: [],
});
const homeSensor = (entity = "home") => use(entity, "home");
const rest = (label?: string): FlowNodeConfig => ({
  kind: "output",
  type: "home",
  entities: [],
  remainder: true,
  icon: "mdi:home-lightning-bolt",
  label,
  level: [],
});

type Watts = Record<string, number | null>;
const now = (nodes: FlowNodeConfig[], watts: Watts, sunDown = false, fossil?: number) =>
  homeNow(
    resolveFlow(nodes, (id) => watts[id] ?? null, sunDown, tools),
    tools,
    fossil,
  );
const names = (rows: { name: string }[]) => rows.map((row) => row.name);

const DAY = { sun: 3400, buy: 900, sell: 0, drain: 1500, charge: 0, car: 2800 };
const ALL = [solar(), grid(), battery()];

describe("what the home uses", () => {
  test("is everything that flows in, less what flows out", () => {
    const home = now([...ALL, use("car"), rest()], DAY);
    expect(home.watts).toBe(5800);
    expect(home.uses.map((u) => [u.name, u.watts])).toEqual([
      ["EV charging", 2800],
      ["Everything else", 3000],
    ]);
  });

  test("holds the rest a lone device sensor leaves out", () => {
    const home = now([solar(), grid(), use("car")], { sun: 3000, buy: 900, sell: 0, car: 2200 });
    expect(home.watts).toBe(3900);
    expect(names(home.uses)).toEqual(["EV charging"]);
  });

  test("never counts a device twice beside a home sensor", () => {
    const nodes = [solar(), grid(), homeSensor(), use("car")];
    const watts = { sun: 3000, buy: 900, sell: 0, car: 2200 };
    expect(now(nodes, { ...watts, home: 3900 }).watts).toBe(3900);
    expect(now(nodes, { ...watts, home: 1700 }).watts).toBe(3900);
  });

  test("a home sensor is the house, never a device in it", () => {
    const home = now([solar(), homeSensor(), use("car")], { sun: 900, home: 900, car: 200 });
    expect(names(home.uses)).toEqual(["EV charging"]);
  });

  test("an offline home sensor leaves it unknown", () => {
    expect(now([solar(), homeSensor()], { sun: 3000, home: null }).watts).toBeUndefined();
  });

  test("a measured home keeps its number when a source is gone", () => {
    const home = now([solar(), grid(), homeSensor()], {
      sun: 3000,
      buy: null,
      sell: 0,
      home: 3400,
    });
    expect(home.watts).toBe(3400);
  });

  test("a home sensor stands alone while power may leave the home unseen", () => {
    const seen = (nodes: FlowNodeConfig[], watts: Watts) =>
      now([solar(), ...nodes, homeSensor()], watts).watts;
    const buysOnly = grid({ negative: [] });
    const paired = battery();
    expect(seen([], { sun: 4000, home: 500 })).toBe(500);
    expect(seen([paired], { sun: 4000, drain: 0, charge: 0, home: 500 })).toBe(500);
    expect(seen([buysOnly], { sun: 4000, buy: 0, home: 500 })).toBe(500);
    expect(seen([grid()], { sun: 5000, buy: null, sell: null, home: 700 })).toBe(700);
    const asleep = { sun: 4000, buy: 0, sell: 0, drain: null, charge: null, home: 500 };
    expect(seen([grid(), paired], asleep)).toBe(500);
  });

  test("an offline device shows itself missing and the rest keep their numbers", () => {
    const home = now([...ALL, use("car"), rest()], { ...DAY, car: null });
    expect(home.watts).toBe(5800);
    expect(home.uses.map((u) => [u.name, u.missing])).toEqual([
      ["Everything else", false],
      ["EV charging", true],
    ]);
  });
});

describe("sources", () => {
  test("a two-way source keeps both of its readings", () => {
    const [source] = now([grid(), rest()], { buy: 662, sell: 311 }).sources;
    expect(source).toMatchObject({ part: "grid", inW: 662, outW: 311, on: true });
  });

  test("a reading of 50 W or less is shown and stays idle", () => {
    const [source] = now([solar(), rest()], { sun: 40 }).sources;
    expect(source).toMatchObject({ inW: 40, on: false, missing: false });
  });

  test("a source that went quiet by day is missing, and so is the home's number", () => {
    const home = now([solar(), rest()], { sun: null });
    expect(home.sources[0]).toMatchObject({ on: false, missing: true });
    expect(home.watts).toBeUndefined();
    expect(home.uses).toEqual([]);
  });

  test("solar that goes offline at night rests, and the home keeps its number", () => {
    const home = now([solar(), grid(), rest()], { sun: null, buy: 420, sell: 0 }, true);
    expect(home.sources[0]).toMatchObject({ on: false, missing: false });
    expect(home.watts).toBe(420);
  });

  test("solar at dusk still shows its last watts", () => {
    const [source] = now([solar(), rest()], { sun: 40 }, true).sources;
    expect(source).toMatchObject({ inW: 40, on: false, missing: false });
  });

  test("only solar rests: a silent wind turbine is missing at night too", () => {
    const wind = solar("wind", { type: "other", icon: "mdi:wind-turbine", label: "Wind" });
    const [source] = now([wind, rest()], { wind: null }, true).sources;
    expect(source).toMatchObject({ part: "other", missing: true });
  });
});

test("the sun sensor decides the night, and the home's daylight when there is none to read", () => {
  expect(sunIsDown("below_horizon", "day")).toBe(true);
  expect(sunIsDown("above_horizon", "night")).toBe(false);
  expect(sunIsDown(undefined, "night")).toBe(true);
  expect(sunIsDown("unavailable", "dusk")).toBe(true);
  expect(sunIsDown(undefined, "day")).toBe(false);
});

describe("devices", () => {
  test("stand widest first, idle ones next, silent ones last", () => {
    const nodes = [
      use("a", "other", "A"),
      use("b", "other", "B"),
      use("c", "other", "C"),
      use("d", "other", "D"),
    ];
    const home = now([solar(), ...nodes], { sun: 4000, a: null, b: 20, c: 300, d: 1900 });
    expect(names(home.uses)).toEqual(["D", "C", "B", "A"]);
  });

  test("the rest is no row when it is the only one", () => {
    expect(now([solar(), rest()], { sun: 900 }).uses).toEqual([]);
    expect(now([solar(), homeSensor(), rest()], { sun: 900, home: 700 }).uses).toEqual([]);
  });

  test("the rest called Home reads Everything else, and a chosen name stays", () => {
    const with_ = (label?: string) => now([solar(), use("car"), rest(label)], { sun: 900, car: 0 });
    expect(names(with_("Home").uses)).toContain("Everything else");
    expect(names(with_("Lights").uses)).toContain("Lights");
  });

  test("the rest is unknown while a source is", () => {
    const home = now([solar(), grid(), use("car"), rest()], { sun: 900, buy: null, car: 100 });
    expect(home.uses.map((u) => [u.name, u.missing])).toEqual([
      ["EV charging", false],
      ["Everything else", true],
    ]);
  });
});

describe("one source per part", () => {
  test("two solar arrays add up", () => {
    const home = now([solar("roof"), solar("shed"), rest()], { roof: 1200, shed: 3400 });
    expect(home.sources.map((s) => s.inW)).toEqual([1200, 3400]);
    expect(added(home, tools).sources).toMatchObject([{ part: "sun", name: "Solar", inW: 4600 }]);
  });

  test("they stand sun, grid, battery, then the others as one", () => {
    const wind = solar("wind", { type: "other", icon: "mdi:wind-turbine", label: "Wind" });
    const hydro = solar("hydro", { type: "other", icon: "mdi:hydro-power", label: "Stream" });
    const home = now([battery(), wind, hydro, grid(), solar(), rest()], {
      ...DAY,
      wind: 200,
      hydro: 700,
    });
    const { sources } = added(home, tools);
    expect(sources.map((s) => s.part)).toEqual(["sun", "grid", "cell", "other"]);
    expect(sources[3]).toMatchObject({ name: "Other sources", icon: "mdi:hydro-power", inW: 900 });
  });

  test("two batteries show the mean of the levels that report", () => {
    const cell = (level: string) => battery({ level: [level] });
    const home = now([cell("a"), cell("b"), cell("c"), rest()], { drain: 500, a: 40, b: 80 });
    expect(added(home, tools).sources[0]?.level).toBe(60);
  });

  test("a single source keeps its own name", () => {
    const home = now([solar("roof", { label: "Roof" }), rest()], { roof: 1200 });
    expect(names(added(home, tools).sources)).toEqual(["Roof"]);
  });
});

describe("where the power goes", () => {
  const of = (sources: Source[]) => {
    const part = (id: string) => sources.find((s) => s.id === id)?.part ?? id;
    return shares(sources).map((s) => `${part(s.from)}>${part(s.to)} ${s.watts}`);
  };

  test("solar sells first, then charges, then feeds the home", () => {
    const watts = { sun: 4300, buy: 0, sell: 2100, drain: 0, charge: 1500 };
    expect(of(now([...ALL, rest()], watts).sources)).toEqual([
      "sun>grid 2100",
      "sun>cell 1500",
      "sun>home 700",
    ]);
  });

  test("the grid and a battery feed the home", () => {
    expect(of(now([...ALL, rest()], DAY).sources)).toEqual([
      "sun>home 3400",
      "grid>home 900",
      "cell>home 1500",
    ]);
  });

  test("two arrays hand their power on one after the other", () => {
    const watts = { roof: 1000, shed: 2000, buy: 0, sell: 1500 };
    const { sources } = now([solar("roof"), solar("shed"), grid(), rest()], watts);
    expect(shares(sources)).toEqual([
      { from: "node-0", to: "node-2", watts: 1000 },
      { from: "node-1", to: "node-2", watts: 500 },
      { from: "node-1", to: "home", watts: 1500 },
    ]);
  });

  test("an idle source hands out nothing: an inverter on standby is no flow", () => {
    const watts = { sun: 20, buy: 900, sell: 0, drain: 0, charge: 30 };
    expect(of(now([...ALL, rest()], watts).sources)).toEqual(["grid>home 900"]);
  });

  test("a source with no whole reading hands out nothing", () => {
    const { sources } = now([solar("roof", { entities: ["roof", "shed"] } as never), rest()], {
      roof: 1000,
      shed: null,
    });
    expect(shares(sources)).toEqual([]);
  });
});

test("the widest inflow leads, and none does while nothing flows", () => {
  expect(lead(now([...ALL, rest()], DAY))).toBe("sun");
  expect(lead(now([...ALL, rest()], { ...DAY, sun: 0 }))).toBe("cell");
  expect(lead(now([...ALL, rest()], { sun: 20, buy: 0, sell: 0, drain: 0, charge: 0 }))).toBe(
    undefined,
  );
});

test("the grid's clean share is there only with a fossil reading", () => {
  expect(now([grid(), rest()], { buy: 300, sell: 0 }, false, 49.6).clean).toBe(50);
  expect(now([grid(), rest()], { buy: 300, sell: 0 }).clean).toBeUndefined();
});
