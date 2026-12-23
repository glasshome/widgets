import {
  Sheet,
  type SheetFact,
  type TranslationTools,
  useTranslation,
  type WeatherForecast,
} from "@glasshome/widget-sdk";
import { For, Show } from "solid-js";
import { dayHigh, hasTemperature } from "./forecast";
import type { Detail } from "./layout";
import { dayName, forecastTemp, getWeatherIcon, getWeatherIconColor } from "./utils";

const HOUR_STEP = 3;
const HOUR_SLOTS = 6;
const DAY_ROWS = 7;

type Tools = Pick<TranslationTools, "t" | "formatDate" | "formatNumber" | "translateState">;

export function dayRange(tools: Tools, d: WeatherForecast): string {
  const high = forecastTemp(tools, dayHigh(d));
  const low = forecastTemp(tools, d.temp_low);
  const p = d.precipitation_probability ?? 0;
  if (p < 20) return tools.t("sheet.day-range", { high, low });
  const chance = tools.formatNumber(Math.round(p) / 100, { style: "percent" });
  return tools.t("sheet.day-range-rain", { high, low, chance });
}

/** What the weather tile cannot show: the coming hours and days, and the readings beyond the temperature. */
export function WeatherSheet(props: {
  hours: WeatherForecast[];
  days: WeatherForecast[];
  details: Detail[];
}) {
  const tools = useTranslation();
  const hourFacts = (): SheetFact[] =>
    props.hours
      .slice(1)
      .filter((_, i) => i % HOUR_STEP === 0)
      .slice(0, HOUR_SLOTS)
      .map((h) => ({
        icon: getWeatherIcon(h.condition),
        label: tools.formatDate(new Date(h.datetime), { hour: "numeric" }),
        value: forecastTemp(tools, h.temperature),
      }));

  const readings = (): SheetFact[] =>
    props.details.map((d) => ({
      icon: d.rotate != null ? "mdi:weather-windy" : d.icon,
      label: d.label,
      value: d.value,
    }));

  return (
    <>
      <Show when={hasTemperature(props.hours) && hourFacts().length}>
        <Sheet.Section label={tools.t("sheet.next-hours")}>
          <Sheet.Facts items={hourFacts()} />
        </Sheet.Section>
      </Show>
      <Show when={props.days.length}>
        <Sheet.Section label={tools.t("sheet.next-days")}>
          <For each={props.days.slice(0, DAY_ROWS)}>
            {(d) => (
              <Sheet.Row
                icon={getWeatherIcon(d.condition)}
                name={dayName(tools, d.datetime, new Date())}
                state={dayRange(tools, d)}
                tone={getWeatherIconColor(d.condition)}
                active
              />
            )}
          </For>
        </Sheet.Section>
      </Show>
      <Show when={readings().length}>
        <Sheet.Section label={tools.t("sheet.right-now")}>
          <Sheet.Facts items={readings()} />
        </Sheet.Section>
      </Show>
    </>
  );
}
