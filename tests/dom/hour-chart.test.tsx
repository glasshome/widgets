import { WidgetLanguage } from "@glasshome/widget-sdk/testing";
import { render } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { expect, test } from "vitest";
import { HourChart } from "../../src/weather/hour-chart";
import { language } from "../catalog";

const hours = (temperature: number) =>
  Array.from({ length: 6 }, (_, i) => ({
    datetime: `2026-12-07T${String(10 + i).padStart(2, "0")}:00:00Z`,
    temperature: temperature + i,
    precipitation_probability: 90,
  }));

test("a forecast refresh keeps the rain layers' elements, so their loops do not restart", () => {
  const [forecast, setForecast] = createSignal(hours(10));
  const view = render(() => (
    <WidgetLanguage {...language("weather", "en")}>
      <HourChart hours={forecast()} labelEvery={2} />
    </WidgetLanguage>
  ));
  const before = [...view.container.querySelectorAll(".wx-chart-drops")];
  expect(before).toHaveLength(2);
  setForecast(hours(12));
  flush();
  expect([...view.container.querySelectorAll(".wx-chart-drops")]).toEqual(before);
});
