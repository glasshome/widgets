import { useWidget } from "@glasshome/widget-sdk";
import type { JSX } from "@solidjs/web";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import { boundsOf, lengthOf, markIn, marksOn, type Ribbon, strip, walk } from "./bands";
import { PART_COLOURS } from "./colors";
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
  /** The colour its bars or bands have, shown beside the caption. */
  colour?: string;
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
      <For each={props.lines}>
        {(line, i) => (
          <small>
            <Show when={i() === 0 && props.colour}>
              {(colour) => <i class="en-key" style={{ background: colour() }} />}
            </Show>
            {line}
          </small>
        )}
      </For>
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
  const wanted = lengthOf(band.line) / 60;
  return SECONDS.find((seconds) => wanted <= seconds) ?? 6;
}

/** Bands of power, each in its source's colour, with what runs in it. The widest lies on top. */
export function Bands(props: { bands: readonly Ribbon[]; w: number; h: number }): JSX.Element {
  const widget = useWidget();
  const id = createUniqueId();
  const scheme = () => widget.colorScheme();
  const colourOf = (band: Ribbon) => PART_COLOURS[band.colour][scheme()];
  const moving = () => !widget.reducedMotion() && widget.visible();
  const Line = (of: { band: Ribbon }) => (
    <path
      d={of.band.line.d}
      stroke={of.band.open ? `url(#${id}-${of.band.id})` : colourOf(of.band)}
      stroke-width={of.band.width}
    />
  );
  const view = () => `0 0 ${props.w} ${props.h}`;
  return (
    <div class="en-power">
      <svg
        class="en-bands"
        viewBox={view()}
        width={props.w}
        height={props.h}
        fill="none"
        aria-hidden="true"
        data-scheme={scheme()}
      >
        <defs>
          <For each={props.bands.filter((band) => band.open)} keyed={(band) => band.id}>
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
                <stop
                  offset={band().open === "into" ? "0.8" : "0.42"}
                  stop-color={colourOf(band())}
                />
                <stop
                  offset="1"
                  stop-color={colourOf(band())}
                  stop-opacity={band().open === "start" ? 1 : 0}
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
          <For each={props.bands} keyed={(band) => band.id}>
            {(band) => <Line band={band()} />}
          </For>
        </g>
      </svg>
      <For each={props.bands} keyed={(band) => band.id}>
        {(band) => (
          <>
            <svg
              class="en-band"
              viewBox={view()}
              width={props.w}
              height={props.h}
              fill="none"
              aria-hidden="true"
              style={{ "z-index": layer(band()) }}
            >
              <Line band={band()} />
            </svg>
            <Show when={band().flat} fallback={<Marks band={band()} moving={moving()} />}>
              <Show when={moving()}>
                <Light band={band()} />
              </Show>
            </Show>
          </>
        )}
      </For>
    </div>
  );
}

const layer = (band: Ribbon) => Math.round(band.width);

const maskOf = (band: Ribbon) => {
  if (!band.open) return undefined;
  const axis = band.along === "x" ? 0 : 1;
  const back = band.to[axis] < band.from[axis];
  const way = { x: ["right", "left"], y: ["bottom", "top"] }[band.along][back ? 1 : 0];
  return `linear-gradient(to ${way}, ${FADES[band.open]})`;
};

/** Pointed marks walking the band's own curve; standing still they still point where it goes. */
function Marks(props: { band: Ribbon; moving: boolean }): JSX.Element {
  const box = createMemo(() => boundsOf(props.band.line, props.band.width));
  const steps = createMemo(() => walk(props.band.line));
  const count = createMemo(() => marksOn(props.band.line));
  const seconds = createMemo(() => secondsFor(props.band));
  const way = () => Object.fromEntries(steps().map((step, i) => [`--en-at-${i}`, step]));
  const share = (i: number) => (i + 0.5) / count();
  const mark = createMemo(() => markIn(props.band.width));
  /** Standing still, none hides behind the pictures at the band's ends. */
  const rest = (i: number) => Math.round(2 + share(i) * 8);
  return (
    <div
      class={props.moving ? "en-light" : "en-still"}
      data-on={props.band.colour}
      aria-hidden="true"
      style={{
        left: px(box().x),
        top: px(box().y),
        width: px(box().w),
        height: px(box().h),
        "clip-path": strip(props.band.line, props.band.width, box()),
        mask: maskOf(props.band),
        "z-index": layer(props.band),
        "--en-seconds": seconds(),
        ...way(),
      }}
    >
      <For each={Array.from({ length: count() }, (_, i) => i)}>
        {(i) => (
          <b
            data-kind={mark().kind}
            style={{
              left: px(-box().x - mark().w / 2),
              top: px(-box().y - mark().h / 2),
              width: px(mark().w),
              height: px(mark().h),
              transform: `var(--en-at-${rest(i)})`,
              "--en-share": share(i),
            }}
          />
        )}
      </For>
    </div>
  );
}

/** A sheet of highlights sliding along wires, which run level enough for it. */
function Light(props: { band: Ribbon }): JSX.Element {
  const box = createMemo(() => boundsOf(props.band.line, props.band.width));
  const seconds = createMemo(() => secondsFor(props.band));
  return (
    <div
      class="en-light"
      aria-hidden="true"
      style={{
        left: px(box().x),
        top: px(box().y),
        width: px(box().w),
        height: px(box().h),
        "clip-path": strip(props.band.line, props.band.width, box()),
        "--en-seconds": seconds(),
      }}
    >
      <i />
    </div>
  );
}
