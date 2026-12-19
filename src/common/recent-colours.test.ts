import { describe, expect, test } from "bun:test";
import { acceptRecent } from "./recent-colours";

describe("acceptRecent", () => {
  test("keeps up to four hue and saturation pairs", () => {
    expect(acceptRecent([[10, 50]])).toEqual([[10, 50]]);
  });

  test("refuses a list with anything but a pair of numbers", () => {
    expect(acceptRecent([[10, 50], "red"])).toBeUndefined();
  });

  test("refuses five pairs", () => {
    expect(
      acceptRecent([
        [1, 1],
        [2, 2],
        [3, 3],
        [4, 4],
        [5, 5],
      ]),
    ).toBeUndefined();
  });
});
