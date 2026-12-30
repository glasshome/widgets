import { expect, test } from "bun:test";
import { inKwh } from "./kwh";

test("an amount is read in kWh whatever energy unit its meter counts in", () => {
  const one: Record<string, number> = {
    kWh: 1,
    Wh: 1000,
    mWh: 1_000_000,
    MWh: 0.001,
    GWh: 0.000_001,
    MJ: 3.6,
    GJ: 0.0036,
    kcal: 860.42065,
    thm: 0.034_129_562,
  };
  for (const [unit, amount] of Object.entries(one)) expect(inKwh(amount, unit)).toBeCloseTo(1, 5);
});

test("a meter with no energy unit is read as kWh", () => {
  for (const unit of [null, undefined, "", "W", "constructor"]) expect(inKwh(12, unit)).toBe(12);
});
