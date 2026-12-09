import { useWidget } from "@glasshome/widget-sdk";
import { For } from "solid-js";
import { PYLON } from "./pylon-photo";
import "./pylon-art.css";

// Insulator tips in the photo's own box (0..1), left to right per arm.
const TIPS: { x: number; y: number; side: -1 | 1 }[] = [
  { x: 0.028, y: 0.467, side: -1 },
  { x: 0.231, y: 0.261, side: -1 },
  { x: 0.236, y: 0.467, side: -1 },
  { x: 0.762, y: 0.261, side: 1 },
  { x: 0.759, y: 0.467, side: 1 },
  { x: 0.968, y: 0.467, side: 1 },
];

export function PylonArt(props: { lowCarbonPct: number; tint: string }) {
  const widget = useWidget();
  const green = () =>
    Math.round((Math.min(100, Math.max(0, props.lowCarbonPct)) / 100) * TIPS.length);
  const wire = (t: (typeof TIPS)[number]) => {
    const endX = t.side < 0 ? -0.9 : 1.9;
    const sag = 0.1 + t.y * 0.08;
    const midX = (t.x + endX) / 2;
    return `M${t.x} ${t.y} Q${midX} ${t.y + sag} ${endX} ${t.y - 0.02}`;
  };
  return (
    <div class="pylon-art">
      <svg class="pylon-wires" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
        <For each={TIPS}>
          {(t, i) => (
            <path
              d={wire(t)}
              class="pylon-wire"
              style={{ stroke: i() < green() ? props.tint : "var(--muted-foreground)" }}
              data-live={i() < green() ? "true" : undefined}
            />
          )}
        </For>
      </svg>
      <img src={widget.asset(PYLON) ?? undefined} alt="" />
    </div>
  );
}
