import {
  defineWidget,
  useEntities,
  useTranslation,
  useWidget,
  Widget,
  type WidgetProps,
} from "@glasshome/widget-sdk";
import { createMemo, Show } from "solid-js";
import { PART_COLOURS } from "../_energy-shared/colors";
import { dropTitle } from "../common/drop-title";
import { settings } from "./config";
import { GridFace, type GridNow, powerOf } from "./face";
import { deriveVerdict, priceState } from "./verdict";

const firstId = (ids: readonly string[] | undefined): string => ids?.[0] ?? "";

function MeasuredFace(props: { grid: GridNow }) {
  const widget = useWidget();
  const box = createMemo(() => ({ w: widget.size().width, h: widget.size().height }));
  return <GridFace grid={props.grid} box={box()} />;
}

function ElectricityGridWidget(props: WidgetProps<typeof settings>) {
  const { t } = useTranslation();
  const widget = useWidget();
  const co2Id = () => firstId(props.config.co2IntensityEntity);
  const fossilId = () => firstId(props.config.fossilFuelEntity);
  const priceId = () => firstId(props.config.priceEntity);
  const ids = createMemo(() => [co2Id(), fossilId(), priceId()].filter((id) => id !== ""));
  const entities = useEntities(ids);
  const entity = (id: string) => entities().find((one) => one.id === id);
  const reading = (id: string): number | null => {
    const n = Number.parseFloat(entity(id)?.state ?? "");
    return Number.isFinite(n) ? n : null;
  };
  const grid = createMemo((): GridNow => {
    const price = reading(priceId());
    const cheapBelow = props.config.cheapBelow ?? null;
    return {
      verdict: deriveVerdict({ fossilPct: reading(fossilId()), price, cheapBelow }),
      price: priceId()
        ? {
            price,
            unit: entity(priceId())?.unitOfMeasurement ?? "",
            state: priceState(price, cheapBelow),
          }
        : undefined,
      co2: co2Id() ? reading(co2Id()) : undefined,
    };
  });
  const configured = () => fossilId() !== "";
  return (
    <Widget
      tone={PART_COLOURS[powerOf(grid().verdict)][widget.colorScheme()]}
      empty={configured() ? false : { title: t("empty.title"), message: t("empty.message") }}
    >
      <Show when={configured()}>
        <Widget.Layer>
          <MeasuredFace grid={grid()} />
        </Widget.Layer>
      </Show>
    </Widget>
  );
}

export default defineWidget({
  manifest: {
    description: "Is now a good time to use power? Grid carbon intensity and price at a glance",
    icon: "mdi:transmission-tower",
    minSize: { w: 2, h: 1 },
    maxSize: { w: 8, h: 8 },
    defaultSize: { w: 2, h: 2 },
    examples: [
      {
        label: "Full view",
        size: { w: 3, h: 3 },
        config: {
          co2IntensityEntity: ["sensor.electricity_maps_co2_intensity"],
          fossilFuelEntity: ["sensor.electricity_maps_fossil_fuel_percentage"],
          priceEntity: ["sensor.nordpool_current_price"],
          cheapBelow: 0.2,
        },
      },
      {
        label: "Carbon and price",
        size: { w: 2, h: 2 },
        config: {
          co2IntensityEntity: ["sensor.electricity_maps_co2_intensity"],
          fossilFuelEntity: ["sensor.electricity_maps_fossil_fuel_percentage"],
          priceEntity: ["sensor.nordpool_current_price"],
          cheapBelow: 0.2,
        },
      },
      {
        label: "Carbon only",
        size: { w: 2, h: 1 },
        config: {
          co2IntensityEntity: ["sensor.electricity_maps_co2_intensity"],
          fossilFuelEntity: ["sensor.electricity_maps_fossil_fuel_percentage"],
          priceEntity: [],
        },
      },
      {
        label: "Okay time, pricey",
        size: { w: 2, h: 2 },
        config: {
          co2IntensityEntity: ["sensor.electricity_maps_co2_intensity_de"],
          fossilFuelEntity: ["sensor.electricity_maps_fossil_fuel_percentage_de"],
          priceEntity: ["sensor.nordpool_current_price"],
          cheapBelow: 0.15,
        },
      },
      {
        label: "Wait if you can",
        size: { w: 3, h: 3 },
        config: {
          co2IntensityEntity: ["sensor.electricity_maps_co2_intensity_pl"],
          fossilFuelEntity: ["sensor.electricity_maps_fossil_fuel_percentage_pl"],
          priceEntity: ["sensor.nordpool_current_price"],
          cheapBelow: 0.2,
        },
      },
    ],
  },
  settings,
  migrate: { 2: dropTitle },
  check: (config) =>
    config.cheapBelow !== undefined && config.priceEntity.length === 0
      ? [{ field: "cheapBelow", issue: "needs-price" }]
      : [],
  component: ElectricityGridWidget,
});
