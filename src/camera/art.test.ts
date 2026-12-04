import { expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { NO_FEED } from "./art";

it("camera ships the no-feed picture", () => {
  expect(existsSync(join(import.meta.dir, "files", NO_FEED))).toBe(true);
});
