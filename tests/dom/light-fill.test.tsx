import { setState } from "@glasshome/sync-layer/guest";
import { WidgetCtx, type HostWidgetContext } from "@glasshome/widget-sdk/host";
import { render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import light from "../../src/light/index";

const NOW = "2026-12-06T00:00:00.000Z";
const IDS = ["light.a", "light.b", "light.plain"];

function seed(id: string, state: string, attributes: Record<string, unknown>) {
  setState((s) => {
    s.entities[id] = {
      entity_id: id,
      state,
      attributes,
      last_changed: NOW,
      last_updated: NOW,
      context: { id: "c", parent_id: null, user_id: null },
    };
  });
}

afterEach(() => {
  setState((s) => {
    for (const id of IDS) delete s.entities[id];
  });
  flush();
});

const host = {
  updateConfig: () => {},
  canCall: () => true,
  dashboard: () => null,
  viewer: () => ({ name: null }),
  onHoldable: () => {},
  onHeld: () => {},
} as unknown as HostWidgetContext;

function fill(entityIds: string[]) {
  const Light = light.component;
  render(() => (
    <WidgetCtx value={host}>
      <div style={{ width: "302px", height: "242px" }}>
        <Light config={{ title: "Lamp", entityIds, lamp: "bulb" } as never} />
      </div>
    </WidgetCtx>
  ));
  flush();
  return document
    .querySelector<HTMLElement>(".glasshome-widget-slider-fill")
    ?.style.getPropertyValue("--widget-fill-value");
}

describe("the light's fill", () => {
  it("shows the group's level, as the readout does, not the first light's", () => {
    seed("light.a", "off", { supported_color_modes: ["brightness"] });
    seed("light.b", "on", { brightness: 255, supported_color_modes: ["brightness"] });
    const shown = fill(["light.a", "light.b"]);
    expect(document.body.textContent).toContain(`${shown}%`);
    expect(shown).toBe("100");
  });

  it("shows an on/off light as full when on and empty when off", () => {
    seed("light.plain", "on", { supported_color_modes: ["onoff"] });
    expect(fill(["light.plain"])).toBe("100");
    document.body.innerHTML = "";
    seed("light.plain", "off", { supported_color_modes: ["onoff"] });
    expect(fill(["light.plain"])).toBe("0");
  });
});
