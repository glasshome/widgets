import { describe, expect, test } from "bun:test";
import { isLabelled, labelStride } from "./label-stride";

const hours = (first: number, rest: number, count: number) =>
  Array.from({ length: count }, (_, i) => (i === 0 ? first : rest));

describe("labelStride", () => {
  test("labels every hour when every label fits beside the next", () => {
    expect(labelStride(hours(20, 20, 8), 400, 8)).toBe(1);
  });

  test("gives a long first label the room it needs before the next label", () => {
    const short = labelStride(hours(30, 30, 12), 336, 12);
    const long = labelStride(hours(72, 30, 12), 336, 12);
    expect(long).toBeGreaterThan(short);
  });

  test("falls back to the first label alone when nothing else fits", () => {
    const every = labelStride(hours(300, 300, 6), 100, 12);
    expect([0, 1, 2, 3, 4, 5].filter((i) => isLabelled(i, 6, every))).toEqual([0]);
  });
});
