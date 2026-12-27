import { describe, expect, test } from "bun:test";
import { type FlowNodeConfig, partOf, roleOf, validateNodes } from "./node-model";

function input(entities: string[] = ["sensor.in"]): FlowNodeConfig {
  return { kind: "input", entities, level: [] };
}

function output(remainder = false, entities: string[] = ["sensor.out"]): FlowNodeConfig {
  return { kind: "output", entities: remainder ? [] : entities, remainder, level: [] };
}

function bidirectional(): FlowNodeConfig {
  return {
    kind: "bidirectional",
    positive: ["sensor.pos"],
    negative: [],
    signed: [],
    signedOutbound: false,
    priced: false,
    level: [],
  };
}

// test-change-ok: validateNodes returns issue ids for defineWidget check
describe("validateNodes", () => {
  test("empty list is valid (unconfigured, not an error)", () => {
    expect(validateNodes([])).toEqual([]);
  });

  test("at most one remainder", () => {
    expect(validateNodes([input(), output(true), output(true)])).toEqual(["one-remainder"]);
    expect(validateNodes([input(), output(true)])).toEqual([]);
  });

  test("inputs need an output or two-way node to conserve", () => {
    expect(validateNodes([input()])).toEqual(["needs-output"]);
    expect(validateNodes([input(), bidirectional()])).toEqual([]);
    expect(validateNodes([input(), output()])).toEqual([]);
  });

  test("a remainder needs something feeding it", () => {
    expect(validateNodes([output(true)])).toEqual(["remainder-needs-input"]);
    expect(validateNodes([bidirectional(), output(true)])).toEqual([]);
  });

  test("output-only and single bidirectional lists stay legal (old degenerate configs)", () => {
    expect(validateNodes([output()])).toEqual([]);
    expect(validateNodes([output(), output()])).toEqual([]);
    expect(validateNodes([bidirectional()])).toEqual([]);
  });

  test("violations accumulate", () => {
    expect(validateNodes([output(true), output(true)])).toHaveLength(2);
  });
});

describe("what a node stands for", () => {
  const source = (icon?: string): FlowNodeConfig => ({ ...input(), icon });
  const twoWay = (icon?: string, more: object = {}): FlowNodeConfig => ({
    ...bidirectional(),
    icon,
    ...more,
  });

  test("solar by any sun or solar icon", () => {
    for (const icon of ["mdi:solar-power-variant", "mdi:solar-panel", "mdi:sun-wireless"]) {
      expect([partOf(source(icon)), roleOf(source(icon))]).toEqual(["sun", "solar"]);
    }
  });

  test("the grid by its cost switch or its tower", () => {
    expect(partOf(twoWay("mdi:transmission-tower-import"))).toBe("grid");
    expect(partOf(twoWay("mdi:meter-electric", { priced: true }))).toBe("grid");
    expect(roleOf(twoWay("mdi:transmission-tower"))).toBe("grid");
  });

  test("a battery by its icon, or by its level when it has none", () => {
    expect(partOf(twoWay("mdi:battery-70"))).toBe("cell");
    expect(partOf(twoWay("mdi:home-battery-outline"))).toBe("cell");
    expect(partOf(twoWay(undefined, { level: ["sensor.soc"] }))).toBe("cell");
    expect(partOf(twoWay("", { level: ["sensor.soc"] }))).toBe("cell");
  });

  test("anything else that gives power is another source", () => {
    expect(partOf(source("mdi:wind-turbine"))).toBe("other");
    expect(partOf(source())).toBe("other");
    expect(partOf(twoWay("mdi:car-electric", { level: ["sensor.soc"] }))).toBe("other");
    expect(partOf(twoWay())).toBe("other");
  });

  test("a use has no part, and only its icon says home or car", () => {
    const use = (icon?: string): FlowNodeConfig => ({ ...output(), icon });
    expect(partOf(use("mdi:solar-panel"))).toBeUndefined();
    expect(roleOf(use("mdi:home"))).toBe("home");
    expect(roleOf(use("mdi:home-lightning-bolt-outline"))).toBe("home");
    expect(roleOf(use("mdi:home-thermometer"))).toBeUndefined();
    expect(roleOf(use("mdi:car-electric"))).toBe("ev");
  });
});
