import {
  defineWidget,
  field,
  useEntities,
  useEntityCommand,
  useTranslation,
  Widget,
  type WidgetProps,
} from "@glasshome/widget-sdk";
import { createMemo } from "solid-js";
import { fire, shownValue } from "../common/command";
import { switchLines } from "./words";
import { dropTitle } from "../common/drop-title";
import en from "./locales/en.json";

const settings = {
  entityIds: field.entities("switch"),
};

function SwitchWidget(props: WidgetProps<typeof settings>) {
  const tools = useTranslation();

  const entities = useEntities(() => props.config.entityIds);

  const reportedOn = createMemo(() => {
    const ents = entities();
    if (ents.length === 0) return false;
    return ents.some((e) => e.on);
  });
  const power = useEntityCommand(entities, "power");
  const shownOn = shownValue(power, reportedOn);
  const isOn = () => shownOn() ?? false;
  const isToggling = power.busy;

  const activeCount = createMemo(() => entities().filter((e) => e.on).length);

  const lines = createMemo(() =>
    switchLines(tools, {
      sample: entities()[0],
      isOn: isOn(),
      count: entities().length,
      activeCount: activeCount(),
    }),
  );

  const handleTap = () => {
    if (isToggling()) return;
    fire(power.run(!isOn()));
  };

  return (
    <Widget tap={handleTap} tone={isOn() ? "success" : "neutral"} loading={isToggling()}>
      <Widget.Head
        icon={isOn() ? "mdi:power-plug" : "mdi:power-plug-off"}
        eyebrow={lines().eyebrow}
        active={isOn()}
        count={entities().length}
      />
      <Widget.Hero value={lines().hero} />
    </Widget>
  );
}

export default defineWidget({
  messages: en,
  manifest: {
    name: "Switch",
    description: "Toggle switch entities",
    icon: "mdi:power-plug",
    minSize: { w: 1, h: 1 },
    maxSize: { w: 8, h: 8 },
    capabilities: [{ domain: "switch", access: "control" }],
    defaultSize: { w: 2, h: 2 },
    examples: [
      {
        label: "On",
        size: {
          w: 2,
          h: 2,
        },
        config: {
          entityIds: ["switch.fan_living_room"],
        },
      },
      {
        label: "Off",
        size: {
          w: 1,
          h: 1,
        },
        config: {
          entityIds: ["switch.coffee_machine"],
        },
      },
      {
        label: "Switches",
        size: {
          w: 2,
          h: 2,
        },
        config: {
          entityIds: ["switch.coffee_machine", "switch.fan_living_room"],
        },
      },
    ],
  },
  settings,
  migrate: { 2: dropTitle },
  component: SwitchWidget,
});
