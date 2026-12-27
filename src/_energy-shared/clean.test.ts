import { expect, test } from "bun:test";
import { cleanShare } from "./clean";

test("the clean share is what the fossil share leaves, whole and between 0 and 100", () => {
  expect(cleanShare(49.6)).toBe(50);
  expect(cleanShare(0)).toBe(100);
  expect(cleanShare(104)).toBe(0);
  expect(cleanShare(-3)).toBe(100);
});
