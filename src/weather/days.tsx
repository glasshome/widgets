import { Icon, useTranslation, type WeatherForecast } from "@glasshome/widget-sdk";
import { createMemo, For, Show } from "solid-js";
import { dayHigh, tempColor, toCelsius, weekRange } from "./forecast";
import { dayLabel, forecastTemp, getWeatherIcon } from "./utils";

/** Each day's low-to-high as a floating bar on the week's scale: warm days sit high, cold days low. */
export function Days(props: { days: WeatherForecast[]; unit?: string }) {
  const tools = useTranslation();
  const range = createMemo(() => weekRange(props.days));
  const pct = (t: number) => {
    const r = range();
    return r ? ((r.max - t) / (r.max - r.min)) * 100 : 0;
  };
  const color = (t: number) => tempColor(toCelsius(t, props.unit));
  return (
    <ol class="wx-days" aria-label={tools.t("days.aria")}>
      <For keyed={false} each={props.days}>
        {(d) => {
          const high = () => dayHigh(d());
          const low = () => d().temp_low;
          const top = () => high() ?? low() ?? 0;
          const bottom = () => low() ?? top();
          const rain = () => d().precipitation_probability ?? 0;
          return (
            <li class="wx-day">
              <span class="wx-label">{dayLabel(tools, d().datetime, new Date())}</span>
              <Icon icon={getWeatherIcon(d().condition)} class="wx-icon" />
              <span class="wx-rain">
                {rain() >= 20 ? tools.formatNumber(rain() / 100, { style: "percent" }) : ""}
              </span>
              <span class="wx-range">
                <Show when={high() !== undefined || low() !== undefined}>
                  <span
                    class="wx-range-bar"
                    style={{
                      top: `${pct(top())}%`,
                      bottom: `${100 - pct(bottom())}%`,
                      // ui-text-ok: css gradient
                      background: `linear-gradient(to bottom, ${color(top())}, ${color(bottom())})`,
                    }}
                  >
                    <Show when={high() !== undefined}>
                      <span class="wx-temp wx-range-high">{forecastTemp(tools, high())}</span>
                    </Show>
                    <Show when={low() !== undefined}>
                      <span class="wx-range-low">{forecastTemp(tools, low())}</span>
                    </Show>
                  </span>
                </Show>
              </span>
            </li>
          );
        }}
      </For>
    </ol>
  );
}
