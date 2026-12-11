import { describe, expect, test } from "bun:test";
import { languageTools } from "@glasshome/widget-sdk/testing/tools";
import { language } from "../../tests/catalog";
import { aggregateWord } from "./state-word";

describe("aggregateWord", () => {
  test("words a state with no Home Assistant texts loaded", () => {
    const tools = languageTools(language("lock", "en"));
    expect(aggregateWord(tools, "lock", undefined, "unlocked")).toBe("Unlocked");
  });

  test("a sample's device class picks the binary sensor word", () => {
    const tools = languageTools(language("binary-sensor", "en"));
    const sample = {
      kind: "binary_sensor",
      state: "on",
      reach: "online",
      deviceClass: "door",
    } as const;
    expect(aggregateWord(tools, "binary_sensor", sample, "off")).toBe("Closed");
  });

  test("a state outside the contract stays raw", () => {
    const tools = languageTools(language("lock", "en"));
    expect(aggregateWord(tools, "lock", undefined, "ajar")).toBe("ajar");
  });
});
