import { describe, expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { SAMPLES } from "./samples";

describe("picture frame sample photos", () => {
  it.each(Object.keys(SAMPLES))("picture-frame ships a file for %s", (name) => {
    expect(existsSync(join(import.meta.dir, "files", `${name}.webp`))).toBe(true);
  });
});
