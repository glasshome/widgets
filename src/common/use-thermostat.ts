import { type EntityView, useService, useTemperatureUnit } from "@glasshome/widget-sdk";
import { createMemo } from "solid-js";
import { useSetpoints } from "./use-setpoints";

// Home Assistant's own defaults (7 and 35 °C), in the unit it would report them.
const HA_BOUNDS = { C: [7, 35], F: [44.6, 95] } as const;

/** One thermostat's setpoints, bounds and step, committed through climate.set_temperature. */
export function useThermostat(entity: () => EntityView | undefined) {
  const { callService } = useService();
  const systemUnit = useTemperatureUnit();

  const unit = createMemo(() => systemUnit().replace("°", ""));
  const defaults = () => HA_BOUNDS[unit() === "F" ? "F" : "C"];
  const range = () => entity()?.range.setpoint;
  const min = () => range()?.min ?? defaults()[0];
  const max = () => range()?.max ?? defaults()[1];
  const step = () => range()?.step ?? (unit() === "F" ? 1 : 0.5);

  const stateValues = createMemo(() => {
    const setpoint = entity()?.setpoint;
    if (setpoint === undefined) return [];
    return typeof setpoint === "number" ? [setpoint] : [setpoint.low, setpoint.high];
  });

  const setpoints = useSetpoints({
    stateValues,
    min,
    max,
    step,
    commit: (values) => {
      const id = entity()?.id;
      if (!id) return undefined;
      const data =
        values.length === 2
          ? { target_temp_low: values[0], target_temp_high: values[1] }
          : { temperature: values[0] };
      return callService("climate", "set_temperature", data, { entity_id: id });
    },
  });

  return {
    setpoints,
    min,
    max,
    step,
    unit,
    isRange: () => stateValues().length === 2,
  };
}

export type Thermostat = ReturnType<typeof useThermostat>;
