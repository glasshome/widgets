import type { EntityCommand } from "@glasshome/widget-sdk";
import { useFakeTime } from "@glasshome/ui/testing";
import { createRoot, flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { useSetpoints } from "../../src/common/use-setpoints";

describe("the thermostat steppers", () => {
  it("send once for a burst of clicks, with the last value", async () => {
    useFakeTime();
    const run = vi.fn(() => Promise.resolve());
    const command = {
      command: "setpoint",
      value: () => undefined,
      run,
      busy: () => false,
      dragging: () => false,
      done: () => false,
    } as unknown as EntityCommand<number | { low: number; high: number }>;
    const setpoints = createRoot(() =>
      useSetpoints({
        stateValues: () => [21],
        min: () => 7,
        max: () => 30,
        step: () => 0.5,
        command,
      }),
    );
    for (let i = 0; i < 5; i++) {
      setpoints.stepValue(0, 0.5);
      flush();
    }
    expect(run).not.toHaveBeenCalled();
    expect(setpoints.values()).toEqual([23.5]);
    await vi.advanceTimersByTimeAsync(400);
    expect(run).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledWith(23.5);
  });
});
