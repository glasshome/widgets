import { type HostWidgetContext, WidgetCtx } from "@glasshome/widget-sdk/host";
import { render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import clock from "../../src/clock/index";
import header from "../../src/header/index";

const host = {
  updateConfig: () => {},
  canCall: () => true,
  dashboard: () => null,
  viewer: () => ({ name: null }),
  onHoldable: () => {},
  onHeld: () => {},
} as unknown as HostWidgetContext;

function layerAndShell(Component: (props: { config: never }) => unknown, config: object) {
  const view = render(() => (
    <WidgetCtx value={host}>
      <div style={{ width: "302px", height: "142px" }}>
        {(Component as (props: { config: unknown }) => never)({ config })}
      </div>
    </WidgetCtx>
  ));
  flush();
  const shell = view.container.querySelector<HTMLElement>(".glasshome-widget") as HTMLElement;
  const layer = shell.querySelector<HTMLElement>(".glasshome-widget-layer") as HTMLElement;
  return { shell, layer };
}

describe("widgets with their own layout keep the full tile", () => {
  it.each([
    ["clock", clock.component, {}],
    ["header", header.component, { chips: [], where: "everywhere", greeting: false }],
  ])("%s draws edge to edge", (_name, Component, config) => {
    const { shell, layer } = layerAndShell(Component as never, config);
    const a = layer.getBoundingClientRect();
    const b = shell.getBoundingClientRect();
    expect([a.left, a.top, a.width, a.height]).toEqual([
      b.left + shell.clientLeft,
      b.top + shell.clientTop,
      shell.clientWidth,
      shell.clientHeight,
    ]);
  });
});
