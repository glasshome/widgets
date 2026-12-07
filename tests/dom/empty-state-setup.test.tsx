import type { HostWidgetContext } from "@glasshome/widget-sdk/host";
import { WidgetCtx } from "@glasshome/widget-sdk/host";
import { EntityDataContext } from "@glasshome/ui/solid";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, test } from "vitest";
import energyBalance from "../../src/energy-balance/index";

const NO_DATA = {
  entityIdsByDomain: () => ({}),
  useEntities: () => () => [],
  getEntityView: () => undefined,
  useAreas: () => () => [],
};

const NONE = {
  title: "",
  solarEnergyEntity: [],
  gridImportEnergyEntity: [],
  gridExportEnergyEntity: [],
  batteryChargeEnergyEntity: [],
  batteryDischargeEnergyEntity: [],
  homeEnergyEntity: [],
  gridImportPowerEntity: [],
  gridExportPowerEntity: [],
  gridSignedPowerEntity: [],
  solarPowerEntity: [],
  homePowerEntity: [],
};

describe("a widget that is not set up", () => {
  test("an unconfigured energy balance shows the cue, and a tap opens its settings", () => {
    const host = {
      updateConfig: () => {},
      registerDialogOpener: () => {},
      canCall: () => true,
      dashboard: () => null,
      viewer: () => ({ name: null }),
      onHoldable: () => {},
      onHeld: () => {},
      // happy-dom never makes a trusted event, so the host vouches for the press as a realm's does.
      pressing: () => true,
    } as unknown as HostWidgetContext;
    const Widget = energyBalance.component;
    render(() => (
      <EntityDataContext value={NO_DATA}>
        <WidgetCtx value={host}>
          <div style={{ width: "302px", height: "242px" }}>
            <Widget config={NONE as never} />
          </div>
        </WidgetCtx>
      </EntityDataContext>
    ));

    expect(screen.getByText("Tap to set up")).toBeTruthy();
    const shell = document.querySelector<HTMLElement>(".glasshome-widget");
    if (!shell) throw new Error("shell did not render");
    fireEvent.pointerDown(shell, { pointerType: "mouse", button: 0, clientX: 5, clientY: 5 });
    fireEvent.pointerUp(shell, { pointerType: "mouse", button: 0, clientX: 5, clientY: 5 });
    flush();

    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});
