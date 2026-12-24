import {
  Icon,
  useHome,
  useTranslation,
  useWidget,
  type WeatherForecast,
  Widget,
} from "@glasshome/widget-sdk";
import { createMemo, For, Show } from "solid-js";
import { createTextWidths } from "../common/text-width";
import { Days } from "./days";
import { hasTemperature } from "./forecast";
import { HourChart } from "./hour-chart";
import { labelStride } from "./label-stride";
import { scenePhotos } from "./scene-photos";
import { useMotionPaused, WeatherFrost, WeatherSky } from "./sky";
import { dayLabel, forecastTemp, type HeaderLine, hourName, isStormy } from "./utils";

export interface Detail {
  icon: string;
  label: string;
  value: string;
  rotate?: number;
}

export interface Model {
  condition: string;
  wintry: boolean;
  temperature: string;
  /** The unit the forecast is in. */
  unit?: string;
  header: HeaderLine;
  hours: WeatherForecast[];
  days: WeatherForecast[];
  details: Detail[];
}

type Tier = "unmeasured" | "compact" | "row" | "stack" | "split";

const PAD = 16;
const MAX_HOURS = 24;
const MAX_DAYS = 10;
const HOUR_PX = 26;
const LABEL_GAP = 12;
const DAY_GAP = 16;
const DAY_ART_PX = 64;

export function WeatherTile(props: { model: Model }) {
  const widget = useWidget();
  const tools = useTranslation();
  const home = useHome();
  const daylight = () => home().daylight;

  const tier = createMemo<Tier>(() => {
    const { width: w, height: h } = widget.size();
    if (h === 0) return "unmeasured";
    if (h < 130) return w >= 520 ? "row" : "compact";
    return w >= 600 && h >= 300 ? "split" : "stack";
  });
  // One factor from the box: type and the band grow with the tile instead of floating in it.
  const scale = createMemo(() => {
    const { width: w, height: h } = widget.size();
    if (tier() !== "split") return 1;
    return Math.round(Math.min(1.9, Math.max(1, Math.min(w / 620, h / 330))) * 20) / 20;
  });
  const text = () => Math.min(scale(), 1.4);
  const chartShare = () => (widget.size().width >= 1000 ? 0.5 : 0.62);
  const chartWidth = () =>
    tier() === "split" ? widget.size().width * chartShare() : widget.size().width;
  const widths = createTextWidths(() => 12 * text());
  const hourTexts = () =>
    props.model.hours.slice(0, MAX_HOURS).map((h, i) => hourName(tools, h.datetime, i));
  const dayTexts = () =>
    props.model.days.slice(0, MAX_DAYS).map((d) => dayLabel(tools, d.datetime, new Date()));

  const hourCount = createMemo(() => {
    const { width: w, height: h } = widget.size();
    let fit = 0;
    if (tier() === "row") fit = Math.floor((w * 0.5) / 64);
    if (tier() === "stack" && h >= 200) fit = Math.floor((chartWidth() - PAD) / HOUR_PX);
    if (tier() === "split") fit = Math.floor((chartWidth() - PAD) / (HOUR_PX * text()));
    const n = Math.min(MAX_HOURS, fit, props.model.hours.length);
    return n >= 4 && hasTemperature(props.model.hours.slice(0, n)) ? n : 0;
  });
  const dayCount = createMemo(() => {
    const { width: w, height: h } = widget.size();
    const column = Math.max(DAY_ART_PX * text(), widths.widest(dayTexts()) + DAY_GAP * text());
    let fit = 0;
    if (tier() === "stack" && h >= 440) fit = Math.floor((w - PAD * 2) / column);
    if (tier() === "split") fit = Math.floor((w * (w >= 1000 ? 0.3 : 0.38) - PAD) / column);
    const n = Math.min(MAX_DAYS, fit, props.model.days.length);
    return n >= 3 ? n : 0;
  });
  const detailCount = createMemo(() => {
    const { width: w, height: h } = widget.size();
    if (tier() !== "split" || w < 1000) return 0;
    return Math.min(props.model.details.length, h >= 560 ? 6 : 4);
  });
  // Label only every k-th hour, the stride at which the language's labels stay clear of each other.
  const labelEvery = () => {
    const n = hourCount();
    if (!n) return 1;
    const labels = hourTexts().slice(0, n);
    return labelStride(labels.map(widths.widthOf), chartWidth() - PAD, LABEL_GAP * text());
  };
  const dark = () => daylight().phase === "night" || isStormy(props.model.condition);
  const paused = useMotionPaused();

  const hasBand = () => hourCount() > 0 && tier() !== "row";
  const sideScene = () => tier() === "row" && hourCount() > 0;
  // The picture gets its own region; small text only ever sits on the glass below it.
  const sceneShare = () => {
    if (!hasBand()) return 1;
    if (tier() === "split") return 0.78;
    return dayCount() > 0 ? 0.5 : 0.66;
  };

  return (
    <>
      <Widget.Backdrop
        src={widget.asset(scenePhotos(props.model.condition, false, false).sky) ?? undefined}
      />
      <Widget.Layer
        class={[
          "wx-layers",
          "weather",
          hasBand() || sideScene() ? "" : "wx-plain",
          paused() ? "wx-paused" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <Show when={hasBand() || sideScene()}>
          <WeatherFrost
            condition={props.model.condition}
            wintry={props.model.wintry}
            night={daylight().phase === "night"}
          />
        </Show>
        <div
          class={["wx-scene", { dark: dark() }]}
          data-tier={tier()}
          data-side={sideScene() ? "true" : undefined}
          style={
            sideScene()
              ? { width: `${Math.round(widget.size().width * 0.3)}px` }
              : sceneShare() < 1
                ? { height: `${Math.round(widget.size().height * sceneShare())}px` }
                : undefined
          }
        >
          <WeatherSky condition={props.model.condition} wintry={props.model.wintry} />
        </div>
        <div
          class="wx-layout"
          data-tier={tier()}
          data-rich={tier() === "stack" && hourCount() > 0 ? "true" : undefined}
          style={{ "--wx-s": scale(), "--wx-t": text() }}
        >
          <widths.Probe class="wx-measure" texts={[...hourTexts(), ...dayTexts()]} />
          <div class={["wx-now", { dark: dark() }]}>
            <span class="wx-title">{widget.name()}</span>
            <span class="wx-now-temp">
              {props.model.temperature}
              <span class="wx-degree">°</span>
            </span>
            <span class="wx-cond">
              <span class="wx-cond-label">{props.model.header.label}</span>
              <Show when={props.model.header.range}>
                {(range) => <span class="wx-cond-range">{range()}</span>}
              </Show>
            </span>
          </div>
          <Show when={hourCount() > 0 || dayCount() > 0}>
            <div class="wx-band">
              <Show when={dayCount() > 0 && tier() === "stack"}>
                <Days days={props.model.days.slice(0, dayCount())} unit={props.model.unit} />
              </Show>
              <Show when={hourCount() > 0}>
                <Show
                  when={tier() !== "row"}
                  fallback={<HourRow hours={props.model.hours.slice(0, hourCount())} />}
                >
                  <HourChart
                    hours={props.model.hours.slice(0, hourCount())}
                    labelEvery={labelEvery()}
                    unit={props.model.unit}
                  />
                </Show>
              </Show>
              <Show when={dayCount() > 0 && tier() === "split"}>
                <Days days={props.model.days.slice(0, dayCount())} unit={props.model.unit} />
              </Show>
              <Show when={detailCount() > 0}>
                <Details details={props.model.details.slice(0, detailCount())} />
              </Show>
            </div>
          </Show>
        </div>
      </Widget.Layer>
    </>
  );
}

function HourRow(props: { hours: WeatherForecast[] }) {
  const tools = useTranslation();
  return (
    <ol class="wx-row-hours" aria-label={tools.t("hours.aria")}>
      <For keyed={false} each={props.hours}>
        {(h, i) => (
          <li>
            <span class="wx-label">{hourName(tools, h().datetime, i)}</span>
            <span class="wx-temp">{forecastTemp(tools, h().temperature)}</span>
          </li>
        )}
      </For>
    </ol>
  );
}

function Details(props: { details: Detail[] }) {
  return (
    <dl class="wx-details">
      <For each={props.details}>
        {(d) => (
          <div class="wx-detail">
            <dt class="wx-label">
              <Icon
                icon={d.icon}
                style={d.rotate != null ? { transform: `rotate(${d.rotate}deg)` } : undefined}
              />
              {d.label}
            </dt>
            <dd>{d.value}</dd>
          </div>
        )}
      </For>
    </dl>
  );
}
