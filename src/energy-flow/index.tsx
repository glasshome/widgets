import {
  defineWidget,
  useEntities,
  useEntity,
  useHome,
  useTranslation,
  useWidget,
  Widget,
  type WidgetProps,
} from "@glasshome/widget-sdk";
import { createMemo, Show } from "solid-js";
import { PART_COLOURS } from "../_energy-shared/colors";
import { Measured } from "../_energy-shared/measured";
import { powerReadings } from "../_energy-shared/watts";
import { dropTitle } from "../common/drop-title";
import { settings } from "./config";
import { FlowFace } from "./face";
import { isUnconfigured } from "./flow";
import { configEntityIds, type PowerLookup, resolveFlow } from "./graph-adapter";
import { type HomeNow, homeNow, lead, sunIsDown } from "./home";
import { energyFlowMigrations } from "./migrate";
import { validateNodes } from "./node-model";
import { EnergyFlowSheet } from "./sheet";

function MeasuredFace(props: { home: HomeNow }) {
  return <Measured>{(box) => <FlowFace home={props.home} box={box()} />}</Measured>;
}

function EnergyFlowWidget(props: WidgetProps<typeof settings>) {
  const tools = useTranslation();
  const widget = useWidget();
  const house = useHome();

  const ids = createMemo(() => configEntityIds(props.config.nodes));
  const entities = useEntities(ids);
  const sun = useEntity(() => props.config.sunEntity[0] ?? "");
  const fossil = useEntity(() => props.config.fossilFuelEntity[0] ?? "");

  const lookup = createMemo<PowerLookup>(() => {
    const readings = powerReadings(entities());
    return (id) => readings.get(id) ?? null;
  });
  const fossilPct = () => {
    const state = fossil()?.state;
    const share = state ? Number(state) : Number.NaN;
    return Number.isFinite(share) ? share : undefined;
  };

  const flow = createMemo(() =>
    resolveFlow(
      props.config.nodes,
      lookup(),
      sunIsDown(sun()?.state ?? undefined, house().daylight.phase),
      tools,
    ),
  );
  const home = createMemo(() => homeNow(flow(), tools, fossilPct()));
  const unconfigured = createMemo(() => isUnconfigured(flow()));
  const tariff = () => ({ currency: props.config.tariffCurrency, rate: props.config.tariffRate });
  const tone = () => {
    const part = lead(home());
    return part ? PART_COLOURS[part][widget.colorScheme()] : undefined;
  };

  return (
    <Widget
      sheet={unconfigured() ? undefined : () => <EnergyFlowSheet flow={flow()} tariff={tariff()} />}
      tone={tone()}
      // undefined hands the face to the SDK's rule, which sees only sunEntity.
      empty={
        unconfigured()
          ? { title: tools.t("empty.title"), message: tools.t("empty.message") }
          : false
      }
    >
      <Show when={!unconfigured()}>
        <Widget.Layer>
          <MeasuredFace home={home()} />
        </Widget.Layer>
      </Show>
    </Widget>
  );
}

export default defineWidget({
  manifest: {
    description: "Live power flow between solar, grid, battery, home, and EV",
    icon: "mdi:lightning-bolt",
    minSize: { w: 2, h: 1 },
    maxSize: { w: 8, h: 8 },
    defaultSize: { w: 4, h: 4 },
    examples: [
      {
        label: "Solar, battery and EV",
        size: { w: 4, h: 4 },
        config: {
          nodes: [
            {
              kind: "input",
              type: "solar",
              entities: ["sensor.solar_power"],
              label: "Solar",
              icon: "mdi:solar-power-variant",
              level: [],
            },
            {
              kind: "bidirectional",
              type: "battery",
              positive: ["sensor.battery_discharge_power"],
              negative: ["sensor.battery_charge_power"],
              signed: [],
              signedOutbound: false,
              priced: false,
              label: "Battery",
              icon: "mdi:battery-high",
              level: ["sensor.battery_soc"],
            },
            {
              kind: "bidirectional",
              type: "grid",
              positive: ["sensor.grid_import_power"],
              negative: ["sensor.grid_export_power"],
              signed: [],
              signedOutbound: false,
              priced: true,
              label: "Grid",
              icon: "mdi:transmission-tower",
              level: [],
            },
            {
              kind: "output",
              type: "home",
              entities: [],
              remainder: true,
              label: "",
              icon: "mdi:home-lightning-bolt",
              level: [],
            },
            {
              kind: "output",
              type: "car",
              entities: ["sensor.ev_charger_power"],
              remainder: false,
              label: "EV charging",
              icon: "mdi:car-electric",
              level: [],
            },
          ],
          sunEntity: ["sun.sun"],
          fossilFuelEntity: [],
        },
      },
      {
        label: "Solar and grid",
        size: { w: 3, h: 3 },
        config: {
          nodes: [
            {
              kind: "input",
              type: "solar",
              entities: ["sensor.solar_power"],
              label: "Solar",
              icon: "mdi:solar-power-variant",
              level: [],
            },
            {
              kind: "bidirectional",
              type: "grid",
              positive: ["sensor.grid_import_power"],
              negative: ["sensor.grid_export_power"],
              signed: [],
              signedOutbound: false,
              priced: true,
              label: "Grid",
              icon: "mdi:transmission-tower",
              level: [],
            },
            {
              kind: "output",
              type: "home",
              entities: [],
              remainder: true,
              label: "",
              icon: "mdi:home-lightning-bolt",
              level: [],
            },
          ],
          sunEntity: ["sun.sun"],
          fossilFuelEntity: [],
        },
      },
      {
        label: "Solar and battery",
        size: { w: 2, h: 3 },
        config: {
          nodes: [
            {
              kind: "input",
              type: "solar",
              entities: ["sensor.solar_power"],
              label: "Solar",
              icon: "mdi:solar-power-variant",
              level: [],
            },
            {
              kind: "bidirectional",
              type: "battery",
              positive: ["sensor.battery_discharge_power"],
              negative: ["sensor.battery_charge_power"],
              signed: [],
              signedOutbound: false,
              priced: false,
              label: "Battery",
              icon: "mdi:battery-high",
              level: ["sensor.battery_soc"],
            },
            {
              kind: "output",
              type: "home",
              entities: [],
              remainder: true,
              label: "",
              icon: "mdi:home-lightning-bolt",
              level: [],
            },
          ],
          sunEntity: ["sun.sun"],
          fossilFuelEntity: [],
        },
      },
      {
        label: "Solar, battery and seven devices",
        size: { w: 8, h: 6 },
        config: {
          nodes: [
            {
              kind: "input",
              type: "solar",
              entities: ["sensor.solar_power"],
              label: "Solar",
              icon: "mdi:solar-power-variant",
              level: [],
            },
            {
              kind: "bidirectional",
              type: "battery",
              positive: ["sensor.battery_discharge_power"],
              negative: ["sensor.battery_charge_power"],
              signed: [],
              signedOutbound: false,
              priced: false,
              label: "Battery",
              icon: "mdi:battery-high",
              level: ["sensor.battery_soc"],
            },
            {
              kind: "bidirectional",
              type: "grid",
              positive: ["sensor.grid_import_power"],
              negative: ["sensor.grid_export_power"],
              signed: [],
              signedOutbound: false,
              priced: true,
              label: "Grid",
              icon: "mdi:transmission-tower",
              level: [],
            },
            {
              kind: "output",
              type: "car",
              entities: ["sensor.ev_charger_power"],
              remainder: false,
              label: "Car",
              icon: "mdi:car-electric",
              level: [],
            },
            {
              kind: "output",
              type: "other",
              entities: ["sensor.dishwasher_power"],
              remainder: false,
              label: "Dishwasher",
              icon: "mdi:dishwasher",
              level: [],
            },
            {
              kind: "output",
              type: "oven",
              entities: ["sensor.oven_power"],
              remainder: false,
              label: "Oven",
              icon: "mdi:stove",
              level: [],
            },
            {
              kind: "output",
              type: "washer",
              entities: ["sensor.washing_machine_power"],
              remainder: false,
              label: "Washer",
              icon: "mdi:washing-machine",
              level: [],
            },
            {
              kind: "output",
              type: "fridge",
              entities: ["sensor.fridge_power"],
              remainder: false,
              label: "Fridge",
              icon: "mdi:fridge",
              level: [],
            },
            {
              kind: "output",
              type: "other",
              entities: ["sensor.utility_dryer_power"],
              remainder: false,
              label: "Dryer",
              icon: "mdi:tumble-dryer",
              level: [],
            },
            {
              kind: "output",
              type: "other",
              entities: ["sensor.garden_pond_pump_power"],
              remainder: false,
              label: "Pond pump",
              icon: "mdi:fountain",
              level: [],
            },
            {
              kind: "output",
              type: "home",
              entities: [],
              remainder: true,
              label: "",
              icon: "mdi:home-lightning-bolt",
              level: [],
            },
          ],
          sunEntity: ["sun.sun"],
          fossilFuelEntity: [],
        },
      },
    ],
  },
  settings,
  migrate: { ...energyFlowMigrations, 5: dropTitle },
  check: (config) =>
    validateNodes(config.nodes).map((issue) => ({ field: "nodes" as const, issue })),
  component: EnergyFlowWidget,
});
