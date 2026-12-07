import { describe, expect, test } from "bun:test";
import type { EntityView } from "@glasshome/widget-sdk";
import { sensorGroup } from "./group";

const tools = {
  t: (key: string, args?: Record<string, unknown>) => `${key}${JSON.stringify(args ?? {})}`,
};

const sensor = (state: string | null, unit?: string, reach = "online") =>
  ({ id: "sensor.a", state, reach, unitOfMeasurement: unit ?? null }) as unknown as EntityView;

describe("sensorGroup", () => {
  test("one sensor reads as it is", () => {
    expect(sensorGroup(tools, [sensor("21.5", "°C")], "max")).toEqual({
      numericValue: 21.5,
      state: "21.5",
      unit: "°C",
    });
  });

  test("a group combines its numeric readings by the chosen word", () => {
    const entities = [sensor("20", "°C"), sensor("22"), sensor("21"), sensor("off")];
    const read = (type: "mean" | "min" | "max" | "sum" | "median") =>
      sensorGroup(tools, entities, type).numericValue;
    expect(read("mean")).toBe(21);
    expect(read("min")).toBe(20);
    expect(read("max")).toBe(22);
    expect(read("sum")).toBe(63);
    expect(read("median")).toBe(21);
    expect(sensorGroup(tools, entities, "max").unit).toBe("°C");
    expect(sensorGroup(tools, entities, "max").description).toContain("sensor.group.of-count");
  });

  test("an even group's median is the middle pair's mean", () => {
    expect(
      sensorGroup(tools, [sensor("1"), sensor("2"), sensor("4"), sensor("9")], "median")
        .numericValue,
    ).toBe(3);
  });

  test("a group with no number says why", () => {
    expect(
      sensorGroup(
        tools,
        [sensor(null, undefined, "offline"), sensor(null, undefined, "offline")],
        "mean",
      ),
    ).toMatchObject({
      numericValue: null,
      state: "unavailable",
    });
    expect(sensorGroup(tools, [sensor("on"), sensor("off")], "mean").state).toBe("unknown");
  });
});
