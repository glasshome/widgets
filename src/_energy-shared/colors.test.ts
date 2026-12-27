import { describe, expect, test } from "bun:test";
import { arrived, PART_COLOURS } from "./colors";

describe("arrived", () => {
  const whiteIn = (colour: string) => Number(/#fff (\d+)%/.exec(colour)?.[1]);

  test("a band on light glass keeps most of its colour, so it never fades into a bright theme", () => {
    for (const { light } of Object.values(PART_COLOURS)) {
      expect(arrived(light, "light")).toContain(light);
      expect(whiteIn(arrived(light, "light"))).toBeLessThanOrEqual(25);
    }
  });
});
