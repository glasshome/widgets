import { describe, expect, test } from "bun:test";
import { CLOCK_EXAMPLES } from "./examples";

describe("clock examples", () => {
  test("every example follows the member's formats, apart from the 12-hour one", () => {
    expect(CLOCK_EXAMPLES.map((e) => [e.label, e.config.timeFormat, e.config.dateFormat])).toEqual([
      ["Digital", "auto", "auto"],
      ["Analog", "auto", "auto"],
      ["Square", "auto", "auto"],
      ["Digital, large", "auto", "auto"],
      ["Stacked", "auto", "auto"],
      ["12-hour", "12", "auto"],
      ["Analog, large", "auto", "auto"],
    ]);
  });
});
