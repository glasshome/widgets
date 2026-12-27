import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { Picture } from "./draw";
import { BATTERY } from "./sources";

/** The battery, its window filled to its charge; dark glass when no sensor reports one. */
export function BatteryPicture(props: {
  x: number;
  y: number;
  w: number;
  level?: number;
  idle?: boolean;
}): JSX.Element {
  return (
    <Picture of={BATTERY} x={props.x} y={props.y} w={props.w} idle={props.idle}>
      <Show when={props.level !== undefined}>
        <div class="en-slot">
          <i style={{ height: `${Math.min(100, Math.max(0, props.level ?? 0))}%` }} />
        </div>
      </Show>
    </Picture>
  );
}
