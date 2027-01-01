import { describe, expect, test } from "bun:test";
import { languageTools } from "@glasshome/widget-sdk/testing/tools";
import { language } from "../../tests/catalog";
import { configEntityIds, type PowerLookup, resolveFlow } from "./graph-adapter";
import type { BidirectionalNodeConfig, FlowNodeConfig } from "./node-model";

const tools = languageTools(language("energy-flow", "en"));
const resolve = (nodes: FlowNodeConfig[], lookup: PowerLookup, sunBelowHorizon: boolean) =>
  resolveFlow(nodes, lookup, sunBelowHorizon, tools);

function input(entities: string[], label = "Solar"): FlowNodeConfig {
  return {
    kind: "input",
    type: "solar",
    entities,
    label,
    icon: "mdi:solar-power-variant",
    level: [],
  };
}

function output(
  entities: string[],
  overrides: Partial<{ remainder: boolean; label: string; level: string[] }> = {},
): FlowNodeConfig {
  return {
    kind: "output",
    type: "home",
    entities,
    remainder: overrides.remainder ?? false,
    label: overrides.label ?? "Home",
    icon: "mdi:home-lightning-bolt",
    level: overrides.level ?? [],
  };
}

function bidirectional(overrides: Partial<BidirectionalNodeConfig> = {}): FlowNodeConfig {
  return {
    kind: "bidirectional",
    type: "grid",
    positive: [],
    negative: [],
    signed: [],
    signedOutbound: false,
    priced: false,
    label: "Grid",
    icon: "mdi:transmission-tower",
    level: [],
    ...overrides,
  };
}

function lookupFrom(values: Record<string, number | null>): PowerLookup {
  return (id) => (id in values ? (values[id] ?? null) : null);
}

describe("resolveFlow", () => {
  test("empty node list resolves to an unconfigured flow", () => {
    const flow = resolve([], () => null, false);
    expect(flow.nodes).toEqual([]);
    expect(flow.hubW).toBe(0);
  });

  test("input entities sum into one node", () => {
    const flow = resolve(
      [input(["sensor.roof", "sensor.garage"]), output([], { remainder: true })],
      lookupFrom({ "sensor.roof": 1500, "sensor.garage": 800 }),
      false,
    );
    expect(flow.nodes[0]).toMatchObject({ watts: 2300, direction: "in", configured: true });
  });

  test("one unavailable member marks the node stale but sums the rest", () => {
    const flow = resolve(
      [input(["sensor.roof", "sensor.garage"])],
      lookupFrom({ "sensor.roof": 1500, "sensor.garage": null }),
      false,
    );
    expect(flow.nodes[0]).toMatchObject({ watts: 1500, stale: true });
  });

  test("dual sensors split a two-way node by side", () => {
    const flow = resolve(
      [bidirectional({ positive: ["sensor.imp"], negative: ["sensor.exp"] })],
      lookupFrom({ "sensor.imp": 1200, "sensor.exp": 0 }),
      false,
    );
    expect(flow.nodes[0]).toMatchObject({ watts: 1200, direction: "in" });
  });

  test("signed sensor maps negative to outgoing", () => {
    const flow = resolve(
      [bidirectional({ signed: ["sensor.grid"] })],
      lookupFrom({ "sensor.grid": -800 }),
      false,
    );
    expect(flow.nodes[0]).toMatchObject({ watts: 800, direction: "out" });
  });

  test("signedOutbound flips the convention (old battery signed)", () => {
    const flow = resolve(
      [bidirectional({ signed: ["sensor.bat"], signedOutbound: true })],
      lookupFrom({ "sensor.bat": 500 }),
      false,
    );
    // Old battery: positive = charging = away from the home.
    expect(flow.nodes[0]).toMatchObject({ watts: 500, direction: "out" });
  });

  test("remainder output soaks up inputs minus measured outputs", () => {
    const flow = resolve(
      [
        input(["sensor.solar"]),
        bidirectional({ signed: ["sensor.grid"], priced: true }),
        output([], { remainder: true }),
      ],
      lookupFrom({ "sensor.solar": 2000, "sensor.grid": 500 }),
      false,
    );
    // grid import 500 + solar 2000 = 2500 home (old grid_plus_solar math).
    expect(flow.nodes[2]).toMatchObject({ watts: 2500, direction: "out", configured: true });
    expect(flow.hubW).toBe(2500);
  });

  test("remainder subtracts measured outputs and outgoing two-way flow", () => {
    const flow = resolve(
      [
        input(["sensor.solar"]),
        bidirectional({ negative: ["sensor.chg"] }),
        output(["sensor.ev"], { label: "EV" }),
        output([], { remainder: true }),
      ],
      lookupFrom({ "sensor.solar": 3000, "sensor.chg": 400, "sensor.ev": 1000 }),
      false,
    );
    expect(flow.nodes[3]?.watts).toBe(1600);
    // Hub carries outputs only (EV + remainder), not the charging flow.
    expect(flow.hubW).toBe(2600);
  });

  test("remainder is unconfigured while nothing feeds it", () => {
    const flow = resolve([output([], { remainder: true })], () => null, false);
    expect(flow.nodes[0]?.configured).toBe(false);
  });

  test("level entity is surfaced when available", () => {
    const flow = resolve(
      [bidirectional({ signed: ["sensor.bat"], level: ["sensor.soc"] })],
      lookupFrom({ "sensor.bat": -300, "sensor.soc": 72 }),
      false,
    );
    expect(flow.nodes[0]?.level).toBe(72);
  });

  test("inputs rest after sunset when producing nothing", () => {
    const rested = resolve([input(["sensor.solar"])], lookupFrom({ "sensor.solar": 10 }), true);
    expect(rested.nodes[0]?.resting).toBe(true);
    const producing = resolve([input(["sensor.solar"])], lookupFrom({ "sensor.solar": 200 }), true);
    expect(producing.nodes[0]?.resting).toBe(false);
  });

  test("configEntityIds collects sensors from every node shape", () => {
    const ids = configEntityIds([
      input(["sensor.solar"]),
      bidirectional({ positive: ["sensor.imp"], negative: ["sensor.exp"], level: ["sensor.soc"] }),
      output(["sensor.ev"], { level: ["sensor.ev_soc"] }),
    ]);
    expect(ids.sort()).toEqual([
      "sensor.ev",
      "sensor.ev_soc",
      "sensor.exp",
      "sensor.imp",
      "sensor.soc",
      "sensor.solar",
    ]);
  });

  test("a node saved before it could be given a type is drawn as it was", () => {
    const untyped = [input(["a"]), bidirectional({ signed: ["b"] })].map(
      ({ type: _, ...node }) => node as FlowNodeConfig,
    );
    expect(resolve(untyped, () => 100, false).nodes.map((n) => n.part)).toEqual(["sun", "grid"]);
  });
});
