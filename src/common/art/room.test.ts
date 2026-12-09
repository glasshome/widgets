import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const AREA_FILES = join(import.meta.dir, "../../area/files");
const kinds = readdirSync(join(import.meta.dir, "assets"))
  .map((file) => file.match(/^room-([a-z]+)-thumb\.webp$/)?.[1])
  .filter((kind) => kind !== undefined);

describe("built-in room photos", () => {
  it("covers every room with a picker thumb", () => {
    expect(kinds.length).toBe(10);
  });

  it.each(kinds)("%s: area ships a file for each scene", (kind) => {
    for (const scene of ["", "-night-off", "-night-on"]) {
      expect(existsSync(join(AREA_FILES, `room-${kind}${scene}.webp`))).toBe(true);
    }
  });
});
