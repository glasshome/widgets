import {
  defineWidget,
  field,
  useEntity,
  useForecast,
  useTranslation,
  Widget,
  type WidgetProps,
} from "@glasshome/widget-sdk";
import { createMemo } from "solid-js";
import { toCelsius, upcomingHours } from "./forecast";
import { weatherDetails } from "./details";
import { type Detail, type Model, WeatherTile } from "./layout";
import { WeatherSheet } from "./sheet";
import { toJson } from "../common/json";
import { formatDegrees, getWeatherIconColor, headerLine } from "./utils";
import "./weather.css";
import { dropTitle } from "../common/drop-title";

const settings = {
  entityIds: field.entities("weather"),
  showForecast: field.toggle({ title: "Show forecast", default: true }),
};
const MAX_DAYS = 10;

const SNOWY = new Set(["snowy", "snowy-rainy"]);

function WeatherWidget(props: WidgetProps<typeof settings>) {
  const tools = useTranslation();

  const entityId = () => props.config.entityIds[0] ?? "";
  const entity = useEntity(entityId);
  const forecast = useForecast(entityId, ["hourly", "daily"]);

  const condition = createMemo(() => entity()?.state ?? undefined);
  const hours = createMemo(() =>
    props.config.showForecast === false
      ? []
      : upcomingHours(forecast()?.forecasts?.hourly ?? [], new Date()),
  );
  const days = createMemo(() =>
    props.config.showForecast === false
      ? []
      : (forecast()?.forecasts?.daily?.slice(0, MAX_DAYS) ?? []),
  );

  // An unavailable entity drops its unit while its forecast stays on screen.
  const unit = createMemo<string | undefined>((last) => entity()?.unitOfMeasurement ?? last);

  const details = (): Detail[] => weatherDetails(tools, entity());

  const model = createMemo((): Model => {
    const t = entity()?.current;
    const sky = condition() ?? "cloudy";
    return {
      condition: sky,
      wintry: SNOWY.has(sky) || (t != null && toCelsius(t, unit()) <= 0),
      temperature: t != null ? formatDegrees(tools, t) : "--",
      unit: unit(),
      header: headerLine(tools, condition(), days(), new Date()),
      hours: hours(),
      days: days(),
      details: details(),
    };
  });

  const sheetHours = createMemo(() =>
    upcomingHours(forecast()?.forecasts?.hourly ?? [], new Date()),
  );
  const sheetDays = createMemo(() => forecast()?.forecasts?.daily ?? []);
  const extras = () =>
    !!entity() && (sheetHours().length > 1 || sheetDays().length > 0 || details().length > 0);

  return (
    <Widget
      debug={{ forecast: toJson(forecast()) }}
      sheet={
        extras()
          ? () => <WeatherSheet hours={sheetHours()} days={sheetDays()} details={details()} />
          : undefined
      }
      tone={getWeatherIconColor(condition())}
    >
      <WeatherTile model={model()} />
    </Widget>
  );
}

export default defineWidget({
  manifest: {
    description: "The sky outside, the hours and days ahead",
    icon: "mdi:weather-partly-cloudy",
    minSize: { w: 2, h: 1 },
    maxSize: { w: 12, h: 8 },
    examples: [
      {
        label: "Partly cloudy",
        size: { w: 4, h: 3 },
        config: { entityIds: ["weather.demo_partly_cloudy"], showForecast: true },
      },
      {
        label: "Centerpiece",
        size: { w: 8, h: 5 },
        config: { entityIds: ["weather.demo_rainy"], showForecast: true },
      },
      {
        label: "Snow",
        size: { w: 4, h: 4 },
        config: { entityIds: ["weather.demo_snowy"], showForecast: true },
      },
      {
        label: "Strip",
        size: { w: 6, h: 1 },
        config: { entityIds: ["weather.demo_sunny"], showForecast: true },
      },
    ],
  },
  settings,
  migrate: { 2: dropTitle },
  component: WeatherWidget,
});
