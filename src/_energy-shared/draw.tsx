import { useWidget } from "@glasshome/widget-sdk";
import type { JSX } from "@solidjs/web";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import { boundsOf, type Ribbon, strip } from "./bands";
import { arrived, PART_COLOURS } from "./colors";
import type { PictureFile } from "./picture";
import "./look.css";

const px = (value: number) => `${Math.round(value * 100) / 100}px`;

/** A photo centred on a point; `children` are drawn on top of it, in shares of its box. */
export function Picture(props: {
  of: PictureFile;
  x: number;
  y: number;
  w: number;
  idle?: boolean;
  children?: JSX.Element;
}): JSX.Element {
  const widget = useWidget();
  return (
    <div
      class="en-m"
      data-idle={props.idle ? "true" : undefined}
      style={{
        left: px(props.x),
        top: px(props.y),
        width: px(props.w),
        height: px(props.w / props.of.ratio),
      }}
    >
      <img src={widget.asset(props.of.file) ?? undefined} alt="" />
      {props.children}
    </div>
  );
}

/** A number over its caption, centred on a row; `side` is the edge `x` names. */
export function Words(props: {
  value: string;
  unit?: string;
  lines: readonly string[];
  x: number;
  y: number;
  side: "left" | "right" | "mid";
  size?: "s" | "home" | "home-m" | "home-s" | "home-xs";
  /** How wide it may get before its lines are cut short, in px. */
  room?: number;
  idle?: boolean;
  class?: string;
}): JSX.Element {
  return (
    <div
      class={["en-t", props.class]}
      data-side={props.side}
      data-size={props.size}
      data-idle={props.idle ? "true" : undefined}
      style={{
        left: px(props.x),
        top: px(props.y),
        "max-width": props.room === undefined ? undefined : px(props.room),
      }}
    >
      <span>{props.value}</span>
      <Show when={props.unit}>{(unit) => <b>{unit()}</b>}</Show>
      <For each={props.lines}>{(line) => <small>{line}</small>}</For>
    </div>
  );
}

const SECONDS = [2, 3, 4, 6];

const FADES = {
  start: "transparent, #000 10%",
  end: "#000 42%, transparent",
  into: "#000 72%, transparent 90%",
};

/** Longer bands take longer, in fixed steps: a new duration would restart the light. */
function secondsFor(band: Ribbon): number {
  const { w, h } = boundsOf(band.line, 0);
  const wanted = Math.hypot(w, h) / 60;
  return SECONDS.find((seconds) => wanted <= seconds) ?? 6;
}

/** Bands of light, each in its source's colour and warm white where it arrives. */
export function Bands(props: { bands: readonly Ribbon[]; w: number; h: number }): JSX.Element {
  const widget = useWidget();
  const id = createUniqueId();
  const scheme = () => widget.colorScheme();
  const colourOf = (band: Ribbon) => PART_COLOURS[band.colour][scheme()];
  const moving = () => !widget.reducedMotion() && widget.visible();
  const lines = () => (
    <For each={props.bands} keyed={(band) => band.id}>
      {(band) => (
        <path
          d={band().line.d}
          stroke={band().flat ? colourOf(band()) : `url(#${id}-${band().id})`}
          stroke-width={band().width}
        />
      )}
    </For>
  );
  return (
    <>
      <svg
        class="en-bands"
        viewBox={`0 0 ${props.w} ${props.h}`}
        width={props.w}
        height={props.h}
        fill="none"
        aria-hidden="true"
        data-scheme={scheme()}
      >
        <defs>
          <For each={props.bands.filter((band) => !band.flat)} keyed={(band) => band.id}>
            {(band) => (
              <linearGradient
                id={`${id}-${band().id}`}
                gradientUnits="userSpaceOnUse"
                x1={band().from[0]}
                y1={band().from[1]}
                x2={band().to[0]}
                y2={band().open === "into" ? band().from[1] : band().to[1]}
              >
                <stop
                  offset="0"
                  stop-color={colourOf(band())}
                  stop-opacity={band().open === "start" ? 0 : 1}
                />
                <stop offset="0.1" stop-color={colourOf(band())} />
                <stop offset="0.42" stop-color={colourOf(band())} />
                <Show when={band().open === "into"}>
                  <stop offset="0.8" stop-color={arrived(colourOf(band()), scheme())} />
                </Show>
                <stop
                  offset="1"
                  stop-color={arrived(colourOf(band()), scheme())}
                  stop-opacity={band().open === "end" || band().open === "into" ? 0 : 1}
                />
              </linearGradient>
            )}
          </For>
          <filter
            id={`${id}-glow`}
            filterUnits="userSpaceOnUse"
            x="-60"
            y="-60"
            width={props.w + 120}
            height={props.h + 120}
          >
            <feGaussianBlur stdDeviation={Math.min(props.w, 832) / 34} />
          </filter>
        </defs>
        <g class="en-glow" filter={`url(#${id}-glow)`}>
          {lines()}
        </g>
        {lines()}
      </svg>
      <Show when={moving()}>
        <For each={props.bands} keyed={(band) => band.id}>
          {(band) => <Light band={band()} />}
        </For>
      </Show>
    </>
  );
}

function Light(props: { band: Ribbon }): JSX.Element {
  const box = createMemo(() => boundsOf(props.band.line, props.band.width));
  const back = () => {
    const axis = props.band.along === "x" ? 0 : 1;
    return props.band.to[axis] < props.band.from[axis];
  };
  const fade = () => {
    if (!props.band.open) return undefined;
    const way = { x: ["right", "left"], y: ["bottom", "top"] }[props.band.along][back() ? 1 : 0];
    return `linear-gradient(to ${way}, ${FADES[props.band.open]})`;
  };
  const seconds = createMemo(() => secondsFor(props.band));
  return (
    <div
      class="en-light"
      data-along={props.band.along}
      data-back={back() ? "true" : undefined}
      aria-hidden="true"
      style={{
        left: px(box().x),
        top: px(box().y),
        width: px(box().w),
        height: px(box().h),
        "clip-path": strip(props.band.line, props.band.width, box()),
        mask: fade(),
        "--en-seconds": seconds(),
      }}
    >
      <i />
    </div>
  );
}
