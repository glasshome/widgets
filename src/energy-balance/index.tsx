import {
  defineWidget,
  useTranslation,
  useWidget,
  Widget,
  type WidgetProps,
} from "@glasshome/widget-sdk";
import { createMemo, Show } from "solid-js";
import { PART_COLOURS } from "../_energy-shared/colors";
import { dropTitle } from "../common/drop-title";
import { hasMeters } from "./balance";
import { settings } from "./config";
import { type DayView, useDay } from "./day";
import { BalanceFace, ranOn } from "./face";
import { dropLivePower } from "./migrate";

function MeasuredFace(props: { day: DayView }) {
  const widget = useWidget();
  const box = createMemo(() => ({ w: widget.size().width, h: widget.size().height }));
  return <BalanceFace day={props.day} box={box()} />;
}

function EnergyBalanceWidget(props: WidgetProps<typeof settings>) {
  const { t } = useTranslation();
  const widget = useWidget();
  const day = useDay(() => props.config);
  const configured = createMemo(() => hasMeters(props.config));
  return (
    <Widget
      tap={day.next}
      tone={PART_COLOURS[ranOn(day.shown())][widget.colorScheme()]}
      empty={configured() ? false : { title: t("empty.title"), message: t("empty.message") }}
    >
      <Show when={configured()}>
        <Widget.Layer>
          <MeasuredFace day={day} />
        </Widget.Layer>
      </Show>
    </Widget>
  );
}

export default defineWidget({
  manifest: {
    description: "Today's self-sufficiency: how much of your home ran on solar vs the grid",
    icon: "mdi:solar-power",
    minSize: { w: 2, h: 1 },
    maxSize: { w: 8, h: 8 },
    defaultSize: { w: 2, h: 2 },
    examples: [
      {
        label: "Solar and battery",
        size: { w: 3, h: 3 },
        config: {
          solarEnergyEntity: ["sensor.solar_power"],
          gridImportEnergyEntity: ["sensor.grid_import_power"],
          gridExportEnergyEntity: ["sensor.grid_export_power"],
          batteryChargeEnergyEntity: ["sensor.battery_charge_power"],
          batteryDischargeEnergyEntity: ["sensor.battery_discharge_power"],
          homeEnergyEntity: [],
        },
      },
      {
        label: "Grid only",
        size: { w: 2, h: 2 },
        config: {
          solarEnergyEntity: [],
          gridImportEnergyEntity: ["sensor.home_power"],
          gridExportEnergyEntity: [],
          batteryChargeEnergyEntity: [],
          batteryDischargeEnergyEntity: [],
          homeEnergyEntity: [],
        },
      },
      {
        label: "Wide",
        size: { w: 4, h: 2 },
        config: {
          solarEnergyEntity: ["sensor.solar_power"],
          gridImportEnergyEntity: ["sensor.grid_import_power"],
          gridExportEnergyEntity: ["sensor.grid_export_power"],
          batteryChargeEnergyEntity: ["sensor.battery_charge_power"],
          batteryDischargeEnergyEntity: ["sensor.battery_discharge_power"],
          homeEnergyEntity: [],
        },
      },
      {
        label: "Large",
        size: { w: 4, h: 4 },
        config: {
          solarEnergyEntity: ["sensor.solar_power"],
          gridImportEnergyEntity: ["sensor.grid_import_power"],
          gridExportEnergyEntity: ["sensor.grid_export_power"],
          batteryChargeEnergyEntity: ["sensor.battery_charge_power"],
          batteryDischargeEnergyEntity: ["sensor.battery_discharge_power"],
          homeEnergyEntity: [],
        },
      },
    ],
  },
  settings,
  migrate: { 2: dropTitle, 3: dropLivePower },
  component: EnergyBalanceWidget,
});
