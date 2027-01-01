import { describe, expect, test } from "bun:test";
import { type FlowNodeConfig, factsOf, partOf, validateNodes } from "./node-model";
import { typeOf } from "./node-type";

function input(entities: string[] = ["sensor.in"]): FlowNodeConfig {
  return { kind: "input", type: "solar", entities, level: [] };
}

function output(remainder = false, entities: string[] = ["sensor.out"]): FlowNodeConfig {
  return {
    kind: "output",
    type: "other",
    entities: remainder ? [] : entities,
    remainder,
    level: [],
  };
}

function bidirectional(): FlowNodeConfig {
  return {
    kind: "bidirectional",
    type: "battery",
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
  const icons = ["phu:solar-panel", "mdi:battery", "mdi:transmission-tower", "", undefined];
  const partNow = (node: FlowNodeConfig) => partOf(node.kind, typeOf(node));
  const nodes = (icon?: string): FlowNodeConfig[] => [
    { ...input(), type: "solar", icon } as FlowNodeConfig,
    { ...bidirectional(), type: "grid", icon } as FlowNodeConfig,
    { ...bidirectional(), type: "battery", icon } as FlowNodeConfig,
    { ...bidirectional(), type: "car", icon } as FlowNodeConfig,
    { ...input(), type: "other", icon } as FlowNodeConfig,
    { ...output(), type: "fridge", icon } as FlowNodeConfig,
  ];

  test.each(icons)("is what its owner chose, whatever the icon (%p)", (icon) => {
    expect(nodes(icon).map(partNow)).toEqual(["sun", "grid", "cell", "other", "other", undefined]);
    expect(nodes(icon).map((node) => factsOf(node.kind, typeOf(node)).labelKey)).toEqual([
      "node.solar",
      "node.grid",
      "node.battery",
      "node.ev",
      "node.input",
      "node.fridge",
    ]);
  });
});
