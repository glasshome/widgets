import { describe, expect, it } from "bun:test";
import { languageTools } from "@glasshome/widget-sdk/testing/tools";
import { language } from "../../tests/catalog";
import { formatTemp, getConditionLabel, getWeatherIcon, headerLine } from "./utils";

const tools = languageTools(language("weather", "en"));

describe("getConditionLabel", () => {
  it("turns raw Home Assistant states into homeowner copy", () => {
    expect(getConditionLabel(tools, "partlycloudy")).toBe("Partly cloudy");
    expect(getConditionLabel(tools, "clear-night")).toBe("Clear");
    expect(getConditionLabel(tools, "snowy-rainy")).toBe("Sleet");
  });

  it("prettifies an unknown state instead of showing it raw", () => {
    expect(getConditionLabel(tools, "blowing-snow")).toBe("Blowing snow");
    expect(getConditionLabel(tools, "")).toBe("");
  });
});

describe("formatTemp", () => {
  it("writes below-zero readings with a minus sign", () => {
    expect(formatTemp(tools, -2.4)).toBe("\u22122\u00B0");
    expect(formatTemp(tools, 21.6)).toBe("22\u00B0");
  });
});

describe("headerLine", () => {
  const now = new Date(2026, 11, 21, 22, 30);
  const day = (offset: number) => new Date(2026, 11, 21 + offset, 12).toISOString();
  const alone = { label: "Sunny", range: undefined };

  it("shows a range only when today has both temperatures", () => {
    const today = { datetime: day(0), temperature: 22, temp_low: 15 };
    expect(headerLine(tools, "sunny", [today], now)).toEqual({
      label: "Sunny",
      range: "22\u00B0 / 15\u00B0",
    });
    expect(headerLine(tools, "sunny", [{ datetime: day(0), temp_low: 5 }], now)).toEqual(alone);
    expect(headerLine(tools, "sunny", [{ datetime: day(0), temperature: 22 }], now)).toEqual(alone);
    expect(headerLine(tools, "sunny", [], now)).toEqual(alone);
  });

  it("names no condition while the reading is missing", () => {
    expect(headerLine(tools, undefined, [], now)).toEqual({ label: "--", range: undefined });
  });

  it("never shows another day's temperatures as today's", () => {
    const yesterday = { datetime: day(-1), temperature: 30, temp_low: 20 };
    const today = { datetime: day(0), temperature: 22, temp_low: 15 };
    const tomorrow = { datetime: day(1), temperature: 9, temp_low: 2 };
    expect(headerLine(tools, "sunny", [tomorrow], now)).toEqual(alone);
    expect(headerLine(tools, "sunny", [yesterday, today, tomorrow], now).range).toBe(
      "22\u00B0 / 15\u00B0",
    );
  });
});

describe("getWeatherIcon", () => {
  it("draws no weather for a missing condition", () => {
    expect(getWeatherIcon(undefined)).toBe("mdi:minus");
    expect(getWeatherIcon("cloudy")).toBe("mdi:weather-cloudy");
  });
});
