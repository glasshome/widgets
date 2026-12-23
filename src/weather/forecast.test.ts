import { describe, expect, it } from "bun:test";
import type { WeatherForecast } from "@glasshome/widget-sdk";
import {
  bridgeGaps,
  skyChanges,
  smoothPath,
  tempColor,
  toCelsius,
  upcomingHours,
  weekRange,
} from "./forecast";

const hours = (conditions: WeatherForecast["condition"][], start = Date.UTC(2026, 8, 23, 12)) =>
  conditions.map((condition, i) => ({
    datetime: new Date(start + i * 3600_000).toISOString(),
    condition,
  }));

describe("skyChanges", () => {
  it("marks the first hour and every hour the sky turns", () => {
    expect(skyChanges(hours(["sunny", "sunny", "rainy", "pouring", "partlycloudy"]))).toEqual([
      0, 2, 4,
    ]);
  });

  it("treats a clear day running into a clear night as one sky", () => {
    expect(skyChanges(hours(["sunny", "clear-night", "clear-night"]))).toEqual([0]);
  });
});

describe("a missing condition", () => {
  it("is no change of sky", () => {
    expect(skyChanges(hours(["sunny", undefined, "sunny", undefined, "rainy"]))).toEqual([0, 4]);
  });

  it("gives way to the first known sky", () => {
    expect(skyChanges(hours([undefined, undefined, "sunny"]))).toEqual([0, 2]);
  });
});

describe("smoothPath", () => {
  it("starts at the first point and ends at the last", () => {
    const d = smoothPath([
      { x: 0, y: 10 },
      { x: 50, y: 0 },
      { x: 100, y: 20 },
    ]);
    expect(d.startsWith("M0.00,10.00")).toBe(true);
    expect(d.endsWith("100.00,20.00")).toBe(true);
  });
});

describe("upcomingHours", () => {
  it("drops hours that have passed", () => {
    const list = hours(["sunny", "cloudy", "rainy", "fog"]);
    const now = new Date(Date.UTC(2026, 8, 23, 14, 30));
    expect(upcomingHours(list, now).map((h) => h.condition)).toEqual(["rainy", "fog"]);
  });
});

describe("weekRange", () => {
  it("spans the coldest low to the warmest high", () => {
    expect(
      weekRange([
        { datetime: "", temp_high: 20, temp_low: 11 },
        { datetime: "", temperature: 24, temp_low: 9 },
      ]),
    ).toEqual({ min: 9, max: 24 });
  });

  it("keeps a week that opens on a low alone on the scale", () => {
    expect(
      weekRange([
        { datetime: "", temp_low: 5 },
        { datetime: "", temperature: -3, temp_low: -10 },
      ]),
    ).toEqual({ min: -10, max: 5 });
  });
});

describe("bridgeGaps", () => {
  it("draws a missing reading on the line between its neighbours", () => {
    expect(bridgeGaps([10, undefined, undefined, 16, 15])).toEqual([10, 12, 14, 16, 15]);
  });

  it("holds the nearest reading past either end", () => {
    expect(bridgeGaps([undefined, 8, 9, undefined])).toEqual([8, 8, 9, 9]);
  });
});

describe("a temperature's colour", () => {
  it("is the same in a Fahrenheit home and a Celsius home", () => {
    expect(toCelsius(50, "\u00B0F")).toBe(10);
    expect(tempColor(toCelsius(50, "\u00B0F"))).toBe(tempColor(10));
    expect(tempColor(toCelsius(35, "\u00B0F"))).not.toBe(tempColor(toCelsius(90, "\u00B0F")));
  });

  it("reads a home that names no unit as Celsius", () => {
    expect(toCelsius(10, undefined)).toBe(10);
    expect(toCelsius(10, "\u00B0C")).toBe(10);
  });
});
