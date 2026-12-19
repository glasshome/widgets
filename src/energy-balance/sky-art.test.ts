import { describe, expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { SKY } from "./sky-art";

describe("energy balance sky photos", () => {
  it.each(Object.entries(SKY))("%s: energy-balance ships %s", (_, file) => {
    expect(existsSync(join(import.meta.dir, "files", file))).toBe(true);
  });
});
