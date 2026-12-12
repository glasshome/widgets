import {
  defineWidget,
  field,
  Icon,
  useEntities,
  useTranslation,
  Widget,
  type WidgetProps,
} from "@glasshome/widget-sdk";
import { createMemo, For } from "solid-js";
import "./batteries.css";
import { BatteriesSheet } from "./sheet";
import {
  batteryName,
  batteryPercent,
  filterAndSortBatteries,
  getBatteryColor,
  getBatteryIcon,
} from "./utils";
import { dropTitle } from "../common/drop-title";

const settings = {
  threshold: field.number({ title: "Low below (%)", min: 0, max: 100, default: 20 }),
  whitelist: field.stringList({
    title: "Only these batteries",
    description: "Part of a sensor's ID, like kitchen. Empty shows every battery.",
    advanced: true,
  }),
  blacklist: field.stringList({
    title: "Leave out",
    description: "Part of a sensor's ID, like phone.",
    advanced: true,
  }),
};
function BatteriesWidget(props: WidgetProps<typeof settings>) {
  const tools = useTranslation();

  const sensorEntities = useEntities({ kind: "sensor" });

  const batteries = createMemo(() => filterAndSortBatteries(sensorEntities(), props.config));

  const lowCount = createMemo(() => batteries().filter((b) => b.isLow).length);
  const totalCount = createMemo(() => batteries().length);
  const hasLow = createMemo(() => lowCount() > 0);

  const lowestLevel = () => batteries()[0]?.level;

  return (
    <Widget
      sheet={
        totalCount() > 0
          ? () => (
              <BatteriesSheet batteries={batteries()} threshold={props.config.threshold ?? 20} />
            )
          : undefined
      }
      debug={{ batteryCount: totalCount(), lowCount: lowCount() }}
      tone={hasLow() ? "warning" : "success"}
    >
      <Widget.Head
        icon={hasLow() ? "mdi:battery-alert" : "mdi:battery"}
        eyebrow={tools.t("eyebrow", { count: totalCount() })}
        active={hasLow()}
      />
      <Widget.Hero
        value={lowestLevel() === undefined ? "--" : batteryPercent(tools, lowestLevel() ?? 0)}
        sub={hasLow() ? tools.t("low", { count: lowCount() }) : tools.t("all-good")}
        art={
          <div class="batteries-list">
            <For keyed={false} each={batteries().slice(0, 8)}>
              {(battery) => (
                <div class="batteries-row">
                  <Icon
                    icon={getBatteryIcon(battery().level)}
                    width="1em"
                    height="1em"
                    style={{ color: getBatteryColor(battery().level) }}
                  />
                  <span class="batteries-name">{batteryName(battery().entity)}</span>
                  <span class="batteries-level" style={{ color: getBatteryColor(battery().level) }}>
                    {batteryPercent(tools, battery().level)}
                  </span>
                </div>
              )}
            </For>
          </div>
        }
      />
    </Widget>
  );
}

export default defineWidget({
  manifest: {
    description: "The charge left in every battery in your home",
    icon: "mdi:battery",
    minSize: { w: 2, h: 1 },
    maxSize: { w: 8, h: 8 },
    examples: [
      {
        label: "All good",
        size: {
          w: 2,
          h: 2,
        },
        config: {
          threshold: 20,
          whitelist: [],
          blacklist: [],
        },
      },
      {
        label: "One running low",
        size: {
          w: 2,
          h: 2,
        },
        config: {
          threshold: 70,
          whitelist: [],
          blacklist: [],
        },
      },
      {
        label: "Batteries",
        size: {
          w: 2,
          h: 3,
        },
        config: {
          threshold: 20,
          whitelist: [],
          blacklist: [],
        },
      },
      {
        label: "Every battery",
        size: {
          w: 4,
          h: 4,
        },
        config: {
          threshold: 70,
          whitelist: [],
          blacklist: [],
        },
      },
    ],
  },
  settings,
  migrate: { 2: dropTitle },
  component: BatteriesWidget,
});
