import { describe, expect, test } from "bun:test";
import { deriveVerdict as derive, type VerdictInputs } from "./verdict";

function inputs(overrides: Partial<VerdictInputs> = {}): VerdictInputs {
  return { fossilPct: null, price: null, cheapBelow: null, ...overrides };
}

describe("bands", () => {
  test("low-carbon 60 and above is clean", () => {
    expect(derive(inputs({ fossilPct: 40 }))?.band).toBe("clean");
    expect(derive(inputs({ fossilPct: 0 }))?.band).toBe("clean");
  });
  test("low-carbon 30 to 60 is mixed", () => {
    expect(derive(inputs({ fossilPct: 41 }))?.band).toBe("mixed");
    expect(derive(inputs({ fossilPct: 70 }))?.band).toBe("mixed");
  });
  test("low-carbon below 30 is dirty", () => {
    expect(derive(inputs({ fossilPct: 71 }))?.band).toBe("dirty");
    expect(derive(inputs({ fossilPct: 100 }))?.band).toBe("dirty");
  });
  test("fossil percentage is clamped to 0..100", () => {
    expect(derive(inputs({ fossilPct: -5 }))?.band).toBe("clean");
    expect(derive(inputs({ fossilPct: 150 }))?.band).toBe("dirty");
    expect(derive(inputs({ fossilPct: 150 }))?.cleanPct).toBe(0);
  });
  test("missing or non-finite fossil data yields null", () => {
    expect(derive(inputs())).toBeNull();
    expect(derive(inputs({ fossilPct: Number.NaN }))).toBeNull();
  });
});

describe("price", () => {
  const state = (price: number | null, cheapBelow: number | null = null, fossilPct = 20) =>
    derive({ fossilPct, price, cheapBelow })?.price;

  test("under the threshold is cheap, at it or over it is pricey, in every band", () => {
    for (const fossil of [20, 50, 90]) {
      expect(state(0.1, 0.2, fossil)).toBe("cheap");
      expect(state(0.2, 0.2, fossil)).toBe("pricey");
      expect(state(0.4, 0.2, fossil)).toBe("pricey");
    }
  });
  test("at or below zero is free in every band, with or without a threshold", () => {
    for (const fossil of [20, 50, 90]) {
      expect([state(-0.01, 0.2, fossil), state(0, 0.2, fossil), state(0, null, fossil)]).toEqual([
        "free",
        "free",
        "free",
      ]);
    }
  });
  test("a price without threshold, or a threshold without price, says nothing", () => {
    expect([state(0.1), state(null, 0.2), state(Number.NaN, 0.2)]).toEqual([
      "unknown",
      "unknown",
      "unknown",
    ]);
  });
});
