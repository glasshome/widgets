import { Widget } from "@glasshome/widget-sdk";
import { type JSX } from "@solidjs/web";
import { energyIcons } from "../_energy-shared/icons";

/** The energy-flow widget's head: its title carries the live flow headline ("Running on solar"). */
export function EnergyHeader(props: { headline: string; dimmed?: boolean }): JSX.Element {
  return (
    <div class={props.dimmed ? "opacity-50" : undefined}>
      <Widget.Head icon={energyIcons.home} name={props.headline} />
    </div>
  );
}
