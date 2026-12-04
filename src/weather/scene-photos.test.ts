import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { scenePhotos } from "./scene-photos";

const shipped = (file: string) => existsSync(join(import.meta.dir, "files", file));

describe("weather scene photos", () => {
  test.each(["sunny", "partlycloudy", "rainy", "fog"])("%s: weather ships its sky", (condition) => {
    expect(shipped(scenePhotos(condition, false, false).sky)).toBe(true);
  });

  test.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ] as const)("wintry %s, night %s: weather ships land and near", (wintry, night) => {
    const photos = scenePhotos("sunny", wintry, night);
    expect(shipped(photos.land)).toBe(true);
    expect(shipped(photos.near)).toBe(true);
    expect(photos.land).not.toBe(photos.near);
  });
});
