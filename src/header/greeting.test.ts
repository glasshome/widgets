import { describe, expect, it } from "bun:test";
import { greetingKey } from "./greeting";

describe("greetingKey", () => {
  it("keeps today's boundaries", () => {
    expect(greetingKey(4)).toBe("greeting.night");
    expect(greetingKey(5)).toBe("greeting.morning");
    expect(greetingKey(11)).toBe("greeting.morning");
    expect(greetingKey(12)).toBe("greeting.afternoon");
    expect(greetingKey(17)).toBe("greeting.afternoon");
    expect(greetingKey(18)).toBe("greeting.evening");
    expect(greetingKey(23)).toBe("greeting.evening");
  });
});
