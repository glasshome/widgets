import type { WeatherForecast } from "@glasshome/widget-sdk";
import { WidgetLanguage } from "@glasshome/widget-sdk/testing";
import { render } from "@solidjs/testing-library";
import { describe, expect, test } from "vitest";
import { Days } from "../../src/weather/days";
import { language } from "../catalog";

const datetime = "2026-12-21T12:00:00+00:00";

function draw(day: WeatherForecast) {
  const { container } = render(() => (
    <WidgetLanguage {...language("weather", "en")}>
      <Days days={[day]} />
    </WidgetLanguage>
  ));
  const read = (part: string) => container.querySelector(`.wx-range-${part}`)?.textContent ?? null;
  return {
    high: read("high"),
    low: read("low"),
    bar: container.querySelector(".wx-range-bar") !== null,
  };
}

describe("a day's temperatures", () => {
  test("a day with a high and a low draws both", () => {
    expect(draw({ datetime, temperature: 22, temp_low: 15 })).toEqual({
      high: "22°",
      low: "15°",
      bar: true,
    });
  });

  test("a day with no low draws its high alone", () => {
    expect(draw({ datetime, temperature: 22 })).toEqual({ high: "22°", low: null, bar: true });
  });

  test("a day with no high draws its low alone", () => {
    expect(draw({ datetime, temp_low: 5 })).toEqual({ high: null, low: "5°", bar: true });
  });

  test("a day with neither temperature draws no bar", () => {
    expect(draw({ datetime })).toEqual({ high: null, low: null, bar: false });
  });
});
