import type { WeatherForecast } from "@glasshome/widget-sdk";
import { WidgetLanguage } from "@glasshome/widget-sdk/testing";
import { render } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import { describe, expect, test } from "vitest";
import { Days } from "../../src/weather/days";
import { tempColor } from "../../src/weather/forecast";
import { HourChart } from "../../src/weather/hour-chart";
import { WeatherSheet } from "../../src/weather/sheet";
import { language } from "../catalog";

const show = (view: () => JSX.Element) =>
  render(() => <WidgetLanguage {...language("weather", "en")}>{view()}</WidgetLanguage>).container;

const hour = (i: number, reading: Partial<WeatherForecast>): WeatherForecast => ({
  datetime: new Date(Date.UTC(2026, 0, 5, i)).toISOString(),
  ...reading,
});
const iconOf = (el: Element | undefined) => {
  const icon = el?.querySelector("iconify-icon, [data-slot='icon']");
  return icon?.getAttribute("data-icon") ?? icon?.getAttribute("icon") ?? null;
};
const points = (el: Element) => [...el.querySelectorAll<HTMLElement>(".wx-chart-point")];
const temps = (el: Element) =>
  points(el).map((p) => p.querySelector(".wx-temp")?.textContent ?? null);

describe("an hour with no temperature", () => {
  const hours = [20, undefined, 24, 22].map((temperature, i) =>
    hour(i, { temperature, condition: "sunny" }),
  );

  test("reads as missing in its own place, and leaves the scale to the hours that are known", () => {
    const chart = show(() => <HourChart hours={hours} labelEvery={1} />);
    expect(temps(chart)).toEqual(["20°", "--", "24°", "22°"]);
    expect(points(chart).map((p) => p.style.top)).toEqual(["66%", "55%", "44%", "55%"]);
  });

  test("leaves the line without a bead when it is the current hour", () => {
    const chart = show(() => (
      <HourChart hours={[hour(0, { condition: "sunny" }), ...hours.slice(2)]} labelEvery={1} />
    ));
    expect(temps(chart)).toEqual(["--", "24°", "22°"]);
    expect(chart.querySelector(".wx-chart-time")?.textContent).toBe("Now");
    expect(chart.querySelector("[data-now]")).toBeNull();
  });

  test("reads as missing in the sheet", () => {
    const sheet = show(() => <WeatherSheet hours={hours.slice(0, 2)} days={[]} details={[]} />);
    expect(sheet.textContent).toContain("--");
    expect(sheet.textContent).not.toContain("0°");
  });
});

test("hours with no temperature at all are left out of the sheet", () => {
  const hours = [0, 1, 2].map((i) => hour(i, { condition: "sunny" }));
  expect(show(() => <WeatherSheet hours={hours} days={[]} details={[]} />).textContent).toBe("");
});

describe("a missing condition", () => {
  test("draws no weather on the chart", () => {
    const hours = [0, 1, 2].map((i) => hour(i, { temperature: 10 }));
    const chart = show(() => <HourChart hours={hours} labelEvery={1} />);
    expect(points(chart).map(iconOf)).toEqual(["mdi:minus", null, null]);
  });

  test("draws no weather on a day", () => {
    const days = show(() => <Days days={[hour(0, { temperature: 10 })]} />);
    expect(iconOf(days)).toBe("mdi:minus");
  });
});

test("a Fahrenheit home sees the colours a Celsius home sees", () => {
  const chart = (temperatures: number[], unit: string) => {
    const hours = temperatures.map((temperature, i) => hour(i, { temperature }));
    const el = show(() => <HourChart hours={hours} labelEvery={1} unit={unit} />);
    return [...el.querySelectorAll("#wx-chart-ink stop")].map((s) => s.getAttribute("stop-color"));
  };
  expect(chart([32, 50, 86], "°F")).toEqual([0, 10, 30].map(tempColor));
  expect(chart([32, 50, 86], "°F")).toEqual(chart([0, 10, 30], "°C"));

  const bar = (day: Partial<WeatherForecast>, unit: string) =>
    show(() => <Days days={[hour(0, day)]} unit={unit} />).querySelector<HTMLElement>(
      ".wx-range-bar",
    )?.style.background;
  expect(bar({ temperature: 50, temp_low: 32 }, "°F")).toBe(
    bar({ temperature: 10, temp_low: 0 }, "°C"),
  );
});
