import { describe, expect, test } from "bun:test";
import { hasMeters } from "./balance";
import { dropLivePower } from "./migrate";

describe("dropLivePower", () => {
  test("the five live-power settings leave, everything else stays as stored", () => {
    const kept = {
      solarEnergyEntity: ["sensor.solar"],
      gridImportEnergyEntity: ["sensor.bought"],
      homeEnergyEntity: [],
      configVersion: 2,
    };
    const stored = {
      ...kept,
      gridImportPowerEntity: ["sensor.in"],
      gridExportPowerEntity: ["sensor.out"],
      gridSignedPowerEntity: ["sensor.net"],
      solarPowerEntity: ["sensor.panels"],
      homePowerEntity: ["sensor.home"],
    };
    expect(dropLivePower(stored)).toEqual(kept);
  });

  test("a balance that only had a power sensor is no longer set up", () => {
    const meters = { gridImportEnergyEntity: [], homeEnergyEntity: [] };
    const stored = { ...meters, homePowerEntity: ["sensor.home"] };
    expect(dropLivePower(stored)).toEqual(meters);
    expect(hasMeters(meters)).toBe(false);
  });
});

describe("hasMeters", () => {
  test("one meter for the grid or for the home is enough, solar alone is not", () => {
    const none = { gridImportEnergyEntity: [], homeEnergyEntity: [] };
    expect(hasMeters({ ...none, gridImportEnergyEntity: ["sensor.bought"] })).toBe(true);
    expect(hasMeters({ ...none, homeEnergyEntity: ["sensor.home"] })).toBe(true);
    expect(hasMeters(none)).toBe(false);
  });
});
