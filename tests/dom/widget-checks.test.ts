import { readDefinition } from "@glasshome/widget-sdk/host";
import { describe, expect, test } from "vitest";
import grid from "../../src/electricity-grid/index";
import flow from "../../src/energy-flow/index";
import { type FlowNodeConfig, validateNodes } from "../../src/energy-flow/node-model";

const electricityGrid = readDefinition(grid);
const energyFlow = readDefinition(flow);

const input = { kind: "input", entities: ["sensor.in"], level: [] };
const remainder = { kind: "output", entities: [], remainder: true, level: [] };
const output = { kind: "output", entities: ["sensor.out"], remainder: false, level: [] };

describe("electricity-grid check", () => {
  test("a cheap threshold without a price sensor is refused with its own text", () => {
    expect(
      electricityGrid.validate({
        ...electricityGrid.defaultConfig,
        cheapBelow: 0.1,
        priceEntity: [],
      }),
    ).toEqual({
      ok: false,
      issues: [{ path: ["cheapBelow"], message: "Cheap below needs an electricity price sensor." }],
    });
  });

  test("a threshold with a price sensor passes", () => {
    expect(
      electricityGrid.validate({
        ...electricityGrid.defaultConfig,
        cheapBelow: 0.1,
        priceEntity: ["sensor.price"],
      }).ok,
    ).toBe(true);
  });

  test("no threshold needs no sensor", () => {
    expect(electricityGrid.validate(electricityGrid.defaultConfig).ok).toBe(true);
  });
});

describe("energy-flow check", () => {
  test("two remainders are refused", () => {
    const nodes = [remainder, remainder, input];
    expect(validateNodes(nodes as FlowNodeConfig[])).toEqual(["one-remainder"]);
    expect(energyFlow.validate({ ...energyFlow.defaultConfig, nodes })).toEqual({
      ok: false,
      issues: [{ path: ["nodes"], message: "Only one node can be marked as the remainder." }],
    });
  });

  test("an input with nowhere to go is refused", () => {
    expect(energyFlow.validate({ ...energyFlow.defaultConfig, nodes: [input] })).toMatchObject({
      ok: false,
      issues: [{ path: ["nodes"] }],
    });
  });

  test("a conserving shape passes", () => {
    expect(energyFlow.validate({ ...energyFlow.defaultConfig, nodes: [input, output] }).ok).toBe(
      true,
    );
  });
});
