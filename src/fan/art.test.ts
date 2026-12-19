import { describe, expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ART } from "./art";

describe("fan device art", () => {
  it.each(Object.entries(ART))("%s: fan ships %s", (_, file) => {
    expect(existsSync(join(import.meta.dir, "files", file))).toBe(true);
  });
});
