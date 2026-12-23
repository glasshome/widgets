import { expect, test } from "bun:test";
import { powerReadings } from "./watts";

const sensor = (id: string, state: string | null, unitOfMeasurement: string | null = null) => ({
  id,
  state,
  unitOfMeasurement,
});

test("every sensor's power is read in watts", () => {
  const readings = powerReadings([
    sensor("solar", "3.2", "kW"),
    sensor("home", "500", "W"),
    sensor("plant", "2", "MW"),
    sensor("clock", "1500", "mW"),
    sensor("bare", "40"),
  ]);
  expect(Object.fromEntries(readings)).toEqual({
    solar: 3200,
    home: 500,
    plant: 2_000_000,
    clock: 1.5,
    bare: 40,
  });
});

test("a sensor with no number has no reading, and one at zero has", () => {
  const readings = powerReadings([
    sensor("gone", null, "W"),
    sensor("empty", "", "W"),
    sensor("words", "standby", "W"),
    sensor("still", "0", "W"),
  ]);
  expect(Object.fromEntries(readings)).toEqual({ still: 0 });
});
