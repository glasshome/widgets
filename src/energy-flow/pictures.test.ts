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
    ["mdi:car-electric", "car.webp"],
    ["mdi:car", "car.webp"],
    ["mdi:ev-station", "car.webp"],
    ["mdi:bicycle", "bike.webp"],
    ["mdi:bicycle-electric", "bike.webp"],
    ["mdi:heat-pump", "heat-pump.webp"],
    ["mdi:heat-pump-outline", "heat-pump.webp"],
    ["mdi:washing-machine", "washer.webp"],
    ["mdi:water-boiler", "boiler.webp"],
    ["mdi:stove", "oven.webp"],
    ["mdi:toaster-oven", "oven.webp"],
    ["mdi:fridge", "fridge.webp"],
    ["mdi:fridge-outline", "fridge.webp"],
    ["mdi:home", "plug.webp"],
    ["mdi:home-lightning-bolt", "plug.webp"],
    ["mdi:home-lightning-bolt-outline", "plug.webp"],
  ])("%s is shown as %s", (icon, file) => {
    expect(devicePicture(icon)?.file).toBe(file);
  });

  it.each(["mdi:dishwasher", "", "mdi:home-assistant", "constructor"])(
    "%p has no picture, so its own icon is drawn",
    (icon) => {
      expect(devicePicture(icon)).toBeUndefined();
    },
  );
});

it("every picture keeps the shape of its file", () => {
  const icons = ["mdi:car", "mdi:bicycle", "mdi:heat-pump", "mdi:washing-machine"];
  const more = ["mdi:water-boiler", "mdi:stove", "mdi:fridge", "mdi:home"];
  const devices = [...icons, ...more]
    .map(devicePicture)
    .filter((picture): picture is PictureFile => picture !== undefined);
  expect(devices).toHaveLength(8);
  for (const picture of [HOUSE, PYLON, PANELS, BATTERY, ...devices]) {
    expect(picture.ratio, picture.file).toBeCloseTo(ratioOf(picture.file), 3);
  }
});
