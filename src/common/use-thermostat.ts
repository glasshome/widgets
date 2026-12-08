import { type EntityView, useEntityCommand, useHome } from "@glasshome/widget-sdk";
import { createMemo } from "solid-js";
import { useSetpoints } from "./use-setpoints";

/** One thermostat's setpoints and unit, committed through its setpoint command. */
export function useThermostat(entity: () => EntityView | undefined) {
  const setpoint = useEntityCommand(entity, "setpoint");
  const home = useHome();

  const unit = createMemo(() => home().units.temperature.replace("°", ""));

  const stateValues = createMemo(() => {
    const setpoint = entity()?.setpoint;
    if (setpoint === undefined) return [];
    return typeof setpoint === "number" ? [setpoint] : [setpoint.low, setpoint.high];
  });

  const setpoints = useSetpoints({ stateValues, command: setpoint });

  return { setpoint, setpoints, unit };
}

export type Thermostat = ReturnType<typeof useThermostat>;
