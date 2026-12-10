import type { EntityCommand } from "@glasshome/widget-sdk";
import { shownValue } from "./command";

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

/** The setpoints shown: a held or sent value until the entity reports it, so the readout never snaps back mid round-trip. */
export function useSetpoints(options: {
  /** Setpoints from entity attributes: [target] or [low, high]. */
  stateValues: () => number[];
  command: EntityCommand<Setpoint>;
}): { values: () => number[] } {
  const shown = shownValue(options.command, () => toSetpoint(options.stateValues()));
  return { values: () => fromSetpoint(shown()) };
}
