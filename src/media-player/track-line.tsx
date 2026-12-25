import { useTranslation, useWidgetGestures } from "@glasshome/widget-sdk";
import { Show } from "solid-js";
import type { TrackTime } from "./track-time";

/** Where the track is, between its two times. */
export function TrackLine(props: { time: TrackTime }) {
  const { t } = useTranslation();
  return (
    <Show when={props.time.timed()}>
      <div class="mp-track" data-held={props.time.held() ? "" : undefined}>
        <span class="mp-time" aria-hidden="true">
          {props.time.elapsed()}
        </span>
        <Show
          when={props.time.seeks()}
          fallback={
            <div
              class="mp-rail"
              role="progressbar"
              aria-label={t("controls.seek")}
              aria-valuemin={0}
              aria-valuemax={Math.round(props.time.duration())}
              aria-valuenow={Math.round(props.time.position())}
              aria-valuetext={props.time.elapsed()}
              style={{ "--at": props.time.progress() }}
            >
              <Line />
            </div>
          }
        >
          <SeekRail time={props.time} />
        </Show>
        <span class="mp-time" aria-hidden="true">
          {props.time.left()}
        </span>
      </div>
    </Show>
  );
}

const Line = () => (
  <div class="mp-line-rail">
    <div class="mp-line-done" />
  </div>
);

/** The line with a knob: a finger moves it from where it stands, and a tap puts it where it lands. */
function SeekRail(props: { time: TrackTime }) {
  const { t } = useTranslation();
  /** Where a finger is down; a key's tap has no place. */
  let press: { x: number; rail: HTMLElement } | undefined;
  const lift = () => {
    press = undefined;
  };
  const jump = () => {
    if (!press) return;
    const { x, rail } = press;
    const box = new IntersectionObserver(([entry]) => {
      box.disconnect();
      const { left, width } = entry?.boundingClientRect ?? { left: 0, width: 0 };
      if (width > 0) props.time.send(((x - left) / width) * props.time.duration());
    });
    box.observe(rail);
  };
  const gestures = useWidgetGestures(() => ({
    tap: jump,
    slide: {
      value: props.time.position(),
      range: { min: 0, max: props.time.duration() },
      orientation: "horizontal",
      scrollWheelStep: 0,
      onChange: props.time.hold,
      onCommit: props.time.send,
    },
  }));
  return (
    <div
      ref={gestures}
      class="mp-rail mp-rail-seeks"
      role="slider"
      aria-label={t("controls.seek")}
      aria-valuemin={0}
      aria-valuemax={Math.round(props.time.duration())}
      aria-valuenow={Math.round(props.time.position())}
      aria-valuetext={props.time.elapsed()}
      style={{ "--at": props.time.progress() }}
      onPointerDown={(e) => {
        press = { x: e.clientX, rail: e.currentTarget };
      }}
      onPointerUp={lift}
      onPointerCancel={lift}
    >
      <Line />
      <div class="mp-knob-carrier">
        <div class="mp-knob" />
      </div>
    </div>
  );
}
