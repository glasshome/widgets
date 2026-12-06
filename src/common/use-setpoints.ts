import type { EntityCommand } from "@glasshome/widget-sdk";
import { createSignal, onCleanup } from "solid-js";
import { fire, shownValue } from "./command";
import { round1, shiftBand } from "./shift-band";

// The SDK slide's pace (SLIDE_PACE_MS): rapid stepper clicks send once.
const STEP_SEND_MS = 400;

type Setpoint = number | { low: number; high: number };

const toSetpoint = (values: number[]): Setpoint | undefined => {
  const [low, high] = values;
  if (low === undefined) return undefined;
  return high === undefined ? low : { low, high };
};

const fromSetpoint = (setpoint: Setpoint | undefined): number[] => {
  if (setpoint === undefined) return [];
  return typeof setpoint === "number" ? [setpoint] : [setpoint.low, setpoint.high];
};

interface UseSetpointsOptions {
  /** Setpoints from entity attributes: [target] or [low, high]. */
  stateValues: () => number[];
  min: () => number;
  max: () => number;
  step: () => number;
  command: EntityCommand<Setpoint>;
}

interface UseSetpointsResult {
  values: () => number[];
  setPending: (values: number[]) => void;
  commitValues: (values: number[]) => void;
  stepValue: (index: number, delta: number) => void;
  shiftValues: (delta: number) => void;
}

/**
 * Setpoint state shared by temperature controls. A dragged or committed value shows until the
 * entity reports it, so the slider and readout never snap back to the stale attribute mid round-trip.
 */
export function useSetpoints(options: UseSetpointsOptions): UseSetpointsResult {
  const shown = shownValue(options.command, () => toSetpoint(options.stateValues()));
  const [pending, setPending_] = createSignal<Setpoint>();

  const values = () => fromSetpoint(pending() ?? shown());

  const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

  const commitValues = (next: number[]) => {
    const setpoint = toSetpoint(next);
    if (setpoint === undefined) return;
    setPending_(setpoint);
    fire(
      options.command
        .run(setpoint)
        .finally(() => setPending_((held) => (held === setpoint ? undefined : held))),
    );
  };

  const setPending = (next: number[]) => {
    const setpoint = toSetpoint(next);
    if (setpoint !== undefined) setPending_(setpoint);
  };

  let trailing: ReturnType<typeof setTimeout> | undefined;
  let unsent: number[] | undefined;
  const sendHeld = () => {
    clearTimeout(trailing);
    const next = unsent;
    unsent = undefined;
    if (next) commitValues(next);
  };
  // A sheet closed within the pace still sends what was tapped.
  onCleanup(sendHeld);
  const hold = (next: number[]) => {
    setPending(next);
    unsent = next;
    clearTimeout(trailing);
    trailing = setTimeout(sendHeld, STEP_SEND_MS);
  };

  const stepValue = (index: number, delta: number) => {
    const base = values();
    if (base.length === 0) return;
    const next = base.slice();
    let v = clamp(round1(base[index] + delta), options.min(), options.max());
    if (base.length === 2) {
      if (index === 0) v = Math.min(v, next[1] - options.step());
      else v = Math.max(v, next[0] + options.step());
    }
    next[index] = v;
    hold(next);
  };

  const shiftValues = (delta: number) => {
    const next = shiftBand(values(), delta, options.min(), options.max());
    if (next.length === 0) return;
    hold(next);
  };

  return {
    values,
    setPending,
    commitValues,
    stepValue,
    shiftValues,
  };
}
