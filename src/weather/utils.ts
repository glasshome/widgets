import type { TranslationTools, WeatherForecast } from "@glasshome/widget-sdk";
import { capitalised } from "../common/text";
import { dayHigh } from "./forecast";

type Tools = Pick<TranslationTools, "t" | "translateState" | "formatNumber" | "formatDate">;

const WEATHER_ICONS: Record<string, string> = {
  sunny: "mdi:weather-sunny",
  "clear-night": "mdi:weather-night",
  cloudy: "mdi:weather-cloudy",
  partlycloudy: "mdi:weather-partly-cloudy",
  rainy: "mdi:weather-pouring",
  pouring: "mdi:weather-pouring",
  snowy: "mdi:weather-snowy",
  "snowy-rainy": "mdi:weather-snowy-rainy",
  lightning: "mdi:weather-lightning",
  "lightning-rainy": "mdi:weather-lightning-rainy",
  fog: "mdi:weather-fog",
  hail: "mdi:weather-hail",
  windy: "mdi:weather-windy",
  "windy-variant": "mdi:weather-windy-variant",
  exceptional: "mdi:alert-circle-outline",
};

const NO_CONDITION_ICON = "mdi:minus";

export function getWeatherIcon(condition: string | undefined): string {
  if (condition === undefined) return NO_CONDITION_ICON;
  return WEATHER_ICONS[condition] ?? "mdi:weather-cloudy";
}

const WEATHER_ICON_COLORS: Record<string, string> = {
  sunny: "oklch(0.80 0.16 75)",
  "clear-night": "oklch(0.65 0.10 250)",
  cloudy: "oklch(0.70 0.04 250)",
  partlycloudy: "oklch(0.74 0.06 240)",
  rainy: "oklch(0.66 0.14 230)",
  pouring: "oklch(0.62 0.16 235)",
  snowy: "oklch(0.85 0.02 240)",
  "snowy-rainy": "oklch(0.75 0.08 235)",
  hail: "oklch(0.78 0.06 235)",
  fog: "oklch(0.70 0.02 250)",
  lightning: "oklch(0.75 0.18 290)",
  "lightning-rainy": "oklch(0.70 0.16 280)",
  windy: "oklch(0.72 0.05 200)",
  "windy-variant": "oklch(0.72 0.05 200)",
  exceptional: "oklch(0.70 0.20 30)",
};

/** Raw CSS color string for the Widget.Icon color channel per HA weather condition. */
export function getWeatherIconColor(condition: string | undefined): string {
  return WEATHER_ICON_COLORS[condition ?? ""] ?? "oklch(0.70 0.04 250)";
}

/** The SDK's word for a weather state, else the state spelled out. */
export function getConditionLabel(tools: Tools, condition: string): string {
  const word = tools.translateState({
    kind: "weather",
    state: condition,
    reach: "online",
    deviceClass: null,
  });
  if (word !== condition) return word;
  return capitalised(condition.replace(/[-_]/g, " ").trim());
}

export function formatTemp(tools: Tools, value: number | string, unit = "\u00B0"): string {
  const num = typeof value === "string" ? Number.parseFloat(value) : value;
  if (Number.isNaN(num)) return "--";
  return `${formatDegrees(tools, num)}${unit}`;
}

/** A forecast temperature; one the forecast leaves out reads "--". */
export function forecastTemp(tools: Tools, value: number | undefined): string {
  return formatTemp(tools, value ?? Number.NaN);
}

/** Rounded, with a true minus sign so "−2" never reads as a dash. */
export function formatDegrees(tools: Tools, value: number): string {
  return tools.formatNumber(Math.round(value), { signDisplay: "negative" }).replace("-", "\u2212");
}

export interface HeaderLine {
  label: string;
  /** Today's high and low, when the forecast has both. */
  range?: string;
}

export function headerLine(
  tools: Tools,
  condition: string | undefined,
  days: WeatherForecast[],
  now: Date,
): HeaderLine {
  const today = days.find((d) => isSameDay(new Date(d.datetime), now));
  const high = today ? dayHigh(today) : undefined;
  const low = today?.temp_low;
  return {
    label: condition === undefined ? "--" : getConditionLabel(tools, condition),
    range:
      high === undefined || low === undefined
        ? undefined
        : tools.t("sheet.day-range", {
            high: forecastTemp(tools, high),
            low: forecastTemp(tools, low),
          }),
  };
}

function isSameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

/** A day as the tile's narrow columns name it: "Today", then "Tue". */
export function dayLabel(tools: Tools, datetime: string, now: Date): string {
  const d = new Date(datetime);
  if (Number.isNaN(d.getTime())) return "";
  if (isSameDay(d, now)) return tools.t("day.today");
  return tools.formatDate(d, { weekday: "short" });
}

/** A day as the sheet's rows name it: "Today", "Tomorrow", then "Wednesday". */
export function dayName(tools: Tools, datetime: string, now: Date): string {
  const d = new Date(datetime);
  if (Number.isNaN(d.getTime())) return "";
  if (isSameDay(d, now)) return tools.t("day.today");
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (isSameDay(d, tomorrow)) return tools.t("day.tomorrow");
  return tools.formatDate(d, { weekday: "long" });
}

export function hourName(tools: Tools, datetime: string, index: number): string {
  if (index === 0) return tools.t("hour.now");
  return tools.formatDate(new Date(datetime), { hour: "numeric" });
}

export function formatWindSpeed(tools: Tools, value: number | string, unit = "km/h"): string {
  const num = typeof value === "string" ? Number.parseFloat(value) : value;
  if (Number.isNaN(num)) return "--";
  return `${tools.formatNumber(Math.round(num))} ${unit}`;
}

const STORMY = new Set(["rainy", "pouring", "lightning", "lightning-rainy", "hail", "exceptional"]);

/** Conditions whose sky is dark enough that the tile reads in the dark scope. */
export function isStormy(condition: string): boolean {
  return STORMY.has(condition);
}

const AMBIENT_FPS = 12;

/** A loop that steps on one shared frame grid, so every loop in a card repaints on the same frames. */
export function ambientLoop(seconds: number, offset = 0) {
  const steps = Math.max(1, Math.round(seconds * AMBIENT_FPS));
  return {
    steps,
    seconds: steps / AMBIENT_FPS,
    delay: -Math.round(offset * steps) / AMBIENT_FPS,
  };
}
