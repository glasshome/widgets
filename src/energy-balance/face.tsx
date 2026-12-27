import { useHome, useTranslation, useWidget, Widget } from "@glasshome/widget-sdk";
import type { JSX } from "@solidjs/web";
import { createMemo, createUniqueId, For, Match, Show, Switch } from "solid-js";
import type { Part } from "../_energy-shared/bands";
import { BatteryPicture } from "../_energy-shared/battery";
import { PART_COLOURS } from "../_energy-shared/colors";
import { Picture, Words } from "../_energy-shared/draw";
import { PYLON } from "../_energy-shared/pylon";
import { PANELS } from "../_energy-shared/sources";
import { type Day, type DayView, PERIODS, slotsOf } from "./day";
import {
  barsOf,
  type DayPlan,
  type Fact,
  type FactSpot,
  layoutDay,
  type Rect,
  shapesOf,
} from "./layout";
import { grouped, type Meter, type Period, type Slot, type Totals, totals } from "./slots";
import { balanceWords, clear, type Facts, factWords, marks, waitingWords } from "./words";
import "./look.css";

const px = (value: number) => `${Math.round(value * 100) / 100}px`;

const MODE: Record<Period, string> = {
  today: "mode.today",
  week: "mode.week",
  month: "mode.month",
};
const PART_OF = { sun: "sun", cell: "cell", buy: "grid" } as const satisfies Record<Fact, string>;

const SPARE = {
  dark: { from: "#ffc454", to: "#ffd078", low: 0.56 },
  light: { from: PART_COLOURS.sun.light, to: PART_COLOURS.sun.light, low: 0.5 },
};

const factsPicked = ({ meters }: Day): Fact[] => [
  ...(meters.solar ? (["sun"] as const) : []),
  ...(meters.charged || meters.given ? (["cell"] as const) : []),
  "buy",
];

/** A number a missing meter would have gone into is missing with it. */
function factsOf({ meters, missing }: Day, sums: Totals): Facts {
  const known = (meter: Meter, value: number) => (missing.has(meter) ? undefined : value);
  return {
    sun: known("solar", sums.made),
    cell: known("given", sums.stored),
    buy: meters.bought ? known("bought", sums.bought) : missing.size > 0 ? undefined : sums.bought,
    sold: known("sold", sums.sold),
  };
}

/** What the home ran on most: its own power, or the grid's. */
export function ranOn(day: Day): "sun" | "grid" {
  if (!day.meters.solar) return "grid";
  const { own } = totals(day.meters, day.period, day.now);
  return own !== undefined && own < 0.5 && day.missing.size === 0 ? "grid" : "sun";
}

function Bars(props: { rects: readonly Rect[]; box: { w: number; h: number } }): JSX.Element {
  const widget = useWidget();
  const id = createUniqueId();
  const scheme = () => widget.colorScheme();
  const top = (colour: string) =>
    `color-mix(in oklab, ${colour} ${scheme() === "dark" ? 62 : 78}%, #fff3d6)`;
  const shapes = createMemo(() => shapesOf(props.rects));
  const lit = createMemo(() =>
    shapes().flatMap(({ part, d }) => (part === "none" ? [] : [{ part, d }])),
  );
  const powered = createMemo(() => lit().filter(({ part }) => part !== "spare"));
  const ends = (part: Part | "spare") => {
    if (part === "spare") return { ...SPARE[scheme()], high: 0.2 };
    const colour = PART_COLOURS[part][scheme()];
    return { from: colour, to: top(colour), low: 1, high: 1 };
  };
  return (
    <svg
      class="day-bars"
      viewBox={`0 0 ${props.box.w} ${props.box.h}`}
      width={props.box.w}
      height={props.box.h}
      aria-hidden="true"
    >
      <defs>
        <For each={lit()} keyed={({ part }) => part}>
          {(shape) => (
            <linearGradient id={`${id}-${shape().part}`} x1="0" y1="1" x2="0" y2="0">
              <stop
                offset="0"
                stop-color={ends(shape().part).from}
                stop-opacity={ends(shape().part).low}
              />
              <stop
                offset="1"
                stop-color={ends(shape().part).to}
                stop-opacity={ends(shape().part).high}
              />
            </linearGradient>
          )}
        </For>
        <filter
          id={`${id}-glow`}
          filterUnits="userSpaceOnUse"
          x="-40"
          y="-40"
          width={props.box.w + 80}
          height={props.box.h + 80}
        >
          <feGaussianBlur stdDeviation={props.box.w / 40} />
        </filter>
      </defs>
      <g class="day-glow" filter={`url(#${id}-glow)`}>
        <For each={powered()} keyed={({ part }) => part}>
          {(shape) => <path d={shape().d} fill={`url(#${id}-${shape().part})`} />}
        </For>
      </g>
      <For each={shapes()} keyed={({ part }) => part}>
        {(shape) => (
          <path
            d={shape().d}
            fill={shape().part === "none" ? "currentColor" : `url(#${id}-${shape().part})`}
            opacity={shape().part === "none" ? 0.28 : undefined}
          />
        )}
      </For>
    </svg>
  );
}

function FactPicture(props: { spot: FactSpot; idle: boolean }): JSX.Element {
  const at = () => props.spot.photo;
  return (
    <Switch>
      <Match when={props.spot.key === "sun"}>
        <Picture of={PANELS} x={at().x} y={at().y} w={at().w} idle={props.idle} />
      </Match>
      <Match when={props.spot.key === "cell"}>
        <BatteryPicture x={at().x} y={at().y} w={at().w} idle={props.idle} />
      </Match>
      <Match when={props.spot.key === "buy"}>
        <div class="en-pylon">
          <Picture of={PYLON} x={at().x} y={at().y} w={at().w} idle={props.idle} />
        </div>
      </Match>
    </Switch>
  );
}

function FactBlock(props: { spot: FactSpot; facts?: Facts }): JSX.Element {
  const tools = useTranslation();
  const widget = useWidget();
  const idle = () => props.facts?.[props.spot.key] === 0;
  const said = (small: boolean) => factWords(tools, props.spot.key, props.facts, small);
  return (
    <>
      <Show when={props.spot.pool}>
        {(across) => (
          <div
            class="en-pool"
            style={{
              "--en-c": PART_COLOURS[PART_OF[props.spot.key]][widget.colorScheme()],
              left: px(props.spot.photo.x),
              top: px(props.spot.photo.y),
              width: px(across()),
              height: px(across()),
            }}
          />
        )}
      </Show>
      <FactPicture spot={props.spot} idle={idle()} />
      <Show when={props.spot.words}>
        {(words) => (
          <Words
            value={said(words().small).value}
            unit={said(words().small).unit}
            lines={said(words().small).lines}
            x={words().x}
            y={props.spot.y}
            side={words().side}
            room={words().room}
            size={words().small ? "s" : undefined}
            idle={idle()}
          />
        )}
      </Show>
    </>
  );
}

function Labels(props: {
  plan: DayPlan;
  top: number;
  w: number;
  slots: readonly Slot[];
  period: Period;
}): JSX.Element {
  const tools = useTranslation();
  const home = useHome();
  const x = (slot: number) => {
    const { x0, x1 } = props.plan.bars;
    return x0 + ((slot + 0.5) / props.slots.length) * (x1 - x0);
  };
  const placed = createMemo(() => {
    const labels = marks(tools, home(), props.period, props.slots);
    return props.period === "week"
      ? labels.map((mark) => ({ ...mark, x: x(mark.slot) }))
      : clear(labels, x, props.w, props.plan.scale);
  });
  return (
    <For each={placed()} keyed={false}>
      {(mark) => (
        <div
          class="day-mark"
          data-now={mark().now ? "true" : undefined}
          style={{ left: px(mark().x), top: px(props.top) }}
        >
          {mark().text}
        </div>
      )}
    </For>
  );
}

function Picker(props: { day: DayView; at: NonNullable<DayPlan["picker"]> }): JSX.Element {
  const { t } = useTranslation();
  return (
    <div
      class="day-picker"
      data-across={props.at.across ? "true" : undefined}
      style={{
        left: props.at.across ? px(props.at.x) : undefined,
        right: px(props.at.x),
        top: px(props.at.y),
      }}
    >
      <Widget.Choice
        label={t("period")}
        value={props.day.period()}
        options={PERIODS.map((period) => ({ value: period, label: t(MODE[period]) }))}
        onChange={(value) => props.day.pick(PERIODS.find((period) => period === value) ?? "today")}
      />
    </div>
  );
}

/** What a day, a week or a month ran on: a bar for each part of it, in the colours of the sources. */
export function BalanceFace(props: { day: DayView; box: { w: number; h: number } }): JSX.Element {
  const tools = useTranslation();
  const day = () => props.day.shown();
  const facts = createMemo(() => factsPicked(day()));
  const slots = createMemo(() => slotsOf(day()));
  const plan = createMemo(() =>
    props.box.w > 0 && props.box.h > 0
      ? layoutDay(props.box, { facts: facts(), bars: slots().length })
      : undefined,
  );
  const sums = createMemo(() => totals(day().meters, day().period, day().now));
  const known = createMemo(() => (day().ready ? factsOf(day(), sums()) : undefined));
  const said = (compact: boolean) => {
    const solar = facts().includes("sun");
    if (!day().ready) return waitingWords(tools, solar, compact);
    const whole = day().missing.size > 0 ? undefined : sums();
    return balanceWords(tools, day().period, whole, solar, compact);
  };
  return (
    <Show when={plan()}>
      {(drawn) => {
        const bars = createMemo(() =>
          barsOf(grouped(slots(), drawn().bars.by), drawn().bars, drawn().scale),
        );
        const words = createMemo(() => said(drawn().picker === undefined));
        return (
          <div class="en-face" style={{ "--en-s": drawn().scale }}>
            <Bars rects={bars().rects} box={props.box} />
            <Words
              value={words().value}
              unit={words().unit}
              lines={[words().line]}
              x={drawn().number.x}
              y={drawn().number.y}
              side="left"
              room={drawn().number.room}
              size={drawn().number.size}
            />
            <For each={drawn().facts} keyed={(spot) => spot.key}>
              {(spot) => <FactBlock spot={spot()} facts={known()} />}
            </For>
            <Show when={drawn().axis}>
              {(top) => (
                <Labels
                  plan={drawn()}
                  top={top()}
                  w={props.box.w}
                  slots={slots()}
                  period={day().period}
                />
              )}
            </Show>
            <Show when={drawn().names && bars().spare}>
              {(spare) => (
                <div class="day-spare" style={{ left: px(spare().x), top: px(spare().y - 4) }}>
                  {tools.t("to-spare")}
                </div>
              )}
            </Show>
            <Show when={drawn().picker}>{(at) => <Picker day={props.day} at={at()} />}</Show>
          </div>
        );
      }}
    </Show>
  );
}
