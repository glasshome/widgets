import { describe, expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { HOUSE } from "./house-art";

describe("energy flow house", () => {
  it.each(Object.entries(HOUSE))("%s: energy-flow ships %s", (_, file) => {
    expect(existsSync(join(import.meta.dir, "files", file))).toBe(true);
  });
});
