import type { HostWidgetContext } from "@glasshome/widget-sdk/host";
import { WidgetCtx } from "@glasshome/widget-sdk/host";
import { i18nOf } from "@glasshome/widget-sdk/testing/tools";
import { render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { vi } from "vitest";
import clock from "../../src/clock/index";
import type { ClockConfig } from "../../src/clock/types";
import { getDefaultConfig } from "../../src/clock/utils";
import { language } from "../catalog";

/** The clock mounted in a host, its settings view open, in the language `tag` names. */
export function openClockSettings(
  tag: "en" | "fr" | "de" = "en",
  config: ClockConfig = getDefaultConfig(),
) {
  const updateConfig = vi.fn();
  const opener: { open?: ((tab?: string) => void) | null } = {};
  const lang = language("clock", tag);
  const host = {
    updateConfig,
    registerDialogOpener: (open: ((tab?: string) => void) | null) => {
      opener.open = open;
    },
    canCall: () => true,
    dashboard: () => null,
    viewer: () => ({ name: null }),
    onHoldable: () => {},
    onHeld: () => {},
    i18n: () => i18nOf(lang),
  } as unknown as HostWidgetContext;
  const Clock = clock.component;
  render(() => (
    <WidgetCtx value={host}>
      <div style={{ width: "302px", height: "242px" }}>
        <Clock config={config as never} />
      </div>
    </WidgetCtx>
  ));
  flush();
  opener.open?.("edit");
  flush();
  return { updateConfig };
}
