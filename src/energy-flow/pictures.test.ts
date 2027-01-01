import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BATTERY, PANELS, PYLON } from "../_energy-shared/sources";
import { devicePicture, HOUSE, type PictureFile } from "./pictures";

/** Width over height from a WebP's VP8X header. */
function ratioOf(file: string): number {
  const bytes = readFileSync(join(import.meta.dir, "files", file));
  expect(bytes.toString("latin1", 12, 16)).toBe("VP8X");
  return (bytes.readUIntLE(24, 3) + 1) / (bytes.readUIntLE(27, 3) + 1);
}

describe("devicePicture", () => {
  it.each([
    ["car", "car.webp"],
    ["bike", "bike.webp"],
    ["heat-pump", "heat-pump.webp"],
    ["washer", "washer.webp"],
    ["boiler", "boiler.webp"],
    ["oven", "oven.webp"],
    ["fridge", "fridge.webp"],
    ["home", "plug.webp"],
  ] as const)("%s is shown as %s", (type, file) => {
    expect(devicePicture(type)?.file).toBe(file);
  });

  it("something else has no picture, so its icon is drawn", () => {
    expect(devicePicture("other")).toBeUndefined();
  });
});

it("every picture keeps the shape of its file", () => {
  const types = ["car", "bike", "heat-pump", "washer", "boiler", "oven", "fridge", "home"] as const;
  const devices = types
    .map(devicePicture)
    .filter((picture): picture is PictureFile => picture !== undefined);
  expect(devices).toHaveLength(8);
  for (const picture of [HOUSE, PYLON, PANELS, BATTERY, ...devices]) {
    expect(picture.ratio, picture.file).toBeCloseTo(ratioOf(picture.file), 3);
  }
});
