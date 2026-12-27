import { describe, expect, test } from "bun:test";
import { languageTools } from "@glasshome/widget-sdk/testing/tools";
import { language } from "../../tests/catalog";
import type { Band, PriceState } from "./verdict";
import { priceFact, verdictTexts, whyLine, whyThatFits } from "./words";

const en = languageTools(language("electricity-grid", "en"));
const why = (band: Band, price: PriceState) => whyLine(en, { band, price });

describe("the verdict's words", () => {
  test("a dirty grid has a shorter way to say wait", () => {
    expect(verdictTexts(en, "clean")).toEqual(["Good time"]);
    expect(verdictTexts(en, "mixed")).toEqual(["Okay time"]);
    expect(verdictTexts(en, "dirty")).toEqual(["Wait if you can", "Wait a bit"]);
  });

  test("the line under it is said whole: the reason, then the price, then the share", () => {
    const at = (room: number, price: PriceState) =>
      whyThatFits(en, { band: "mixed", price, cleanPct: 48 }, room, 11.5);
    expect(at(220, "pricey")).toBe("Partly clean and pricey right now");
    expect(at(150, "pricey")).toBe("Pricey now");
    expect(at(150, "unknown")).toBe("48% clean");
  });

  test("the line under it says why, for every band and price", () => {
    const prices = ["unknown", "cheap", "pricey", "free"] as const;
    expect(prices.map((price) => why("clean", price))).toEqual([
      "Mostly clean power right now",
      "Clean and cheap right now",
      "Clean, but pricey right now",
      "Clean and free right now",
    ]);
    expect(prices.map((price) => why("mixed", price))).toEqual([
      "Partly clean power right now",
      "Partly clean, and cheap right now",
      "Partly clean and pricey right now",
      "Partly clean, and free right now",
    ]);
    expect(prices.map((price) => why("dirty", price))).toEqual([
      "Mostly fossil power right now",
      "Mostly fossil power, but cheap",
      "Mostly fossil power right now",
      "Mostly fossil power, but free",
    ]);
  });
});

describe("the price", () => {
  const unit = "EUR/kWh";
  test("its caption says what the price is like", () => {
    const line = (state: PriceState) => priceFact(en, { price: 0.18, unit, state }, false).line;
    expect(line("cheap")).toBe("Cheap now");
    expect(line("pricey")).toBe("Pricey now");
    expect(line("free")).toBe("Free now");
    expect(line("unknown")).toBe("Per kWh");
  });

  test("a small box says what the price is for", () => {
    expect(priceFact(en, { price: 0.18, unit, state: "cheap" }, true).line).toBe("Per kWh");
    expect(priceFact(en, { price: 85, unit: "€/MWh", state: "cheap" }, true)).toEqual({
      value: "85 €",
      line: "Per MWh",
    });
  });

  test("a price that is not reporting reads ?", () => {
    expect(priceFact(en, { price: null, unit, state: "unknown" }, false).value).toBe("?");
  });
});
