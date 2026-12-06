import type { EntityView, TranslationTools } from "@glasshome/widget-sdk";
import type { Detail } from "./layout";
import { formatTemp, formatWindSpeed } from "./utils";

type Tools = Pick<TranslationTools, "t" | "translateState" | "formatNumber" | "formatDate">;

const UV_WORDS: [number, string][] = [
  [11, "weather.uv.extreme"],
  [8, "weather.uv.very-high"],
  [6, "weather.uv.high"],
  [3, "weather.uv.moderate"],
  [0, "weather.uv.low"],
];

export function weatherDetails(tools: Tools, sky: EntityView | undefined): Detail[] {
  const out: Detail[] = [];
  const whole = (n: number) => tools.formatNumber(Math.round(n));
  const feels = sky?.feelsLike;
  if (feels != null) {
    out.push({
      icon: "mdi:thermometer",
      label: tools.t("weather.detail.feels-like"),
      value: formatTemp(tools, feels),
    });
  }
  const wind = sky?.wind;
  if (wind != null) {
    const bearing = wind.bearing;
    out.push({
      icon: bearing != null ? "mdi:navigation" : "mdi:weather-windy",
      label: tools.t("weather.detail.wind"),
      value: formatWindSpeed(tools, wind.speed, wind.unit),
      rotate: bearing != null ? bearing + 180 : undefined,
    });
  }
  const humidity = sky?.humidity;
  if (humidity != null) {
    out.push({
      icon: "mdi:water-percent",
      label: tools.t("weather.detail.humidity"),
      value: tools.formatNumber(Math.round(humidity) / 100, { style: "percent" }),
    });
  }
  const uv = sky?.uvIndex;
  if (uv != null) {
    const word = UV_WORDS.find(([min]) => uv >= min)?.[1];
    out.push({
      icon: "mdi:sun-wireless-outline",
      label: tools.t("weather.detail.uv-index"),
      value: `${whole(uv)} ${word ? tools.t(word) : ""}`.trim(),
    });
  }
  const pressure = sky?.pressure;
  if (pressure != null) {
    out.push({
      icon: "mdi:gauge",
      label: tools.t("weather.detail.pressure"),
      value: `${whole(pressure.value)} ${pressure.unit}`,
    });
  }
  const visibility = sky?.visibility;
  if (visibility != null) {
    out.push({
      icon: "mdi:eye-outline",
      label: tools.t("weather.detail.visibility"),
      value: `${whole(visibility.value)} ${visibility.unit}`,
    });
  }
  return out;
}
