import { describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ART } from "../../climate/art";
import { PYLON } from "../../electricity-grid/pylon-photo";
import { SKY } from "../../energy-balance/sky-art";
import { SAMPLES } from "../../picture-frame/samples";

const src = (...parts: string[]) => join(import.meta.dir, "..", "..", ...parts);

const paintedBy = (sheet: string, standIn: string): string | undefined =>
  sheet
    .split(`img[src="${standIn}"] {`)[1]
    ?.match(/^\s*background(?:-image)?: url\("\.\/([a-z/-]+\.webp)"\)/)?.[1];

const expectPainted = (sheetPath: string, standIn: string) => {
  const asset = paintedBy(readFileSync(sheetPath, "utf8"), standIn);
  expect(asset, `${sheetPath} paints nothing for ${standIn}`).toBeDefined();
  expect(existsSync(join(dirname(sheetPath), asset ?? ""))).toBe(true);
};

describe("art that left the module for a stylesheet", () => {
  const photos: [string, string][] = [
    ...Object.values(ART).map((s): [string, string] => ["climate/art.css", s]),
    ...Object.values(SKY).map((s): [string, string] => ["energy-balance/sky-art.css", s]),
    ["electricity-grid/pylon-photo.css", PYLON],
  ];

  it.each(photos)("%s paints %s", (sheet, standIn) => {
    expect(standIn).toStartWith("data:image/svg+xml,");
    expectPainted(src(sheet), standIn);
  });

  it("each picture frame sample's src names a photo the sheet paints", () => {
    const sources = Object.values(SAMPLES).map((sample) => sample.src);
    for (const source of sources) {
      expect(source).toStartWith("data:image/svg+xml,");
      expectPainted(src("picture-frame/sample-art.css"), source);
    }
    expect(new Set(sources).size).toBe(sources.length);
  });
});
