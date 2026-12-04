import { expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { PYLON } from "./pylon-photo";

it("electricity-grid ships the pylon photo", () => {
  expect(existsSync(join(import.meta.dir, "files", PYLON))).toBe(true);
});
