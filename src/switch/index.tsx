import {
  buildDebugData,
  defineWidget,
  field,
  Icon,
  useEntities,
  useEntityCommand,
  useTranslation,
  useWidgetEntityGroup,
  Widget,
  type WidgetDebugData,
  type WidgetProps,
} from "@glasshome/widget-sdk";
import { createMemo, Show } from "solid-js";
import { fire, shownValue } from "../common/command";
import { SwitchSheet } from "./sheet";
import { switchLines } from "./words";
import en from "./locales/en.json";

const settings = {
  title: field.title(),
  entityIds: field.entities("switch"),
};

function SwitchWidget(props: WidgetProps<typeof settings>) {
  const tools = useTranslation();
  const { t } = tools;

  const entities = useEntities(() => props.config.entityIds);

  const { emptyState, hasEntities, count } = useWidgetEntityGroup({
    entities,
    aggregationMode: () => "switch",
    emptyStateConfig: {
      icon: <Icon icon="mdi:power-plug" width={32} />,
      title: t("switch.empty.title"),
      message: t("switch.empty.message"),
    },
  });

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

  const name = () =>
    props.config.title ||
    entities()
      .map((e) => e.friendlyName)
      .join(", ") ||
    t("switch.name");
  const lines = createMemo(() =>
    switchLines(tools, {
      sample: entities()[0],
      isOn: isOn(),
      count: count(),
      activeCount: activeCount(),
    }),
  );

  const handleTap = () => {
    if (isToggling()) return;
    fire(power.run(!isOn()));
  };

  const extras = createMemo(() => entities().length > 1);

  const debugData = createMemo<WidgetDebugData | undefined>(() => {
    const ents = entities();
    if (ents.length === 0) return undefined;
    return buildDebugData(props.config as unknown as Record<string, unknown>, ents);
  });

  return (
    <Widget
      sheet={extras() ? () => <SwitchSheet entities={entities()} name={name()} /> : undefined}
      tile={{
        icon: isOn() ? "mdi:power-plug" : "mdi:power-plug-off",
        tone: isOn() ? "var(--tone-success)" : undefined,
      }}
      debug={debugData()}
      tap={handleTap}
      tone={isOn() ? "success" : "neutral"}
      loading={isToggling()}
      emptyState={emptyState()}
    >
      <Show when={hasEntities()}>
        <Widget.Content>
          <Widget.Glyph icon={isOn() ? "mdi:power-plug" : "mdi:power-plug-off"} />
          <Widget.Head
            icon={isOn() ? "mdi:power-plug" : "mdi:power-plug-off"}
            eyebrow={lines().eyebrow}
            name={name()}
            homeName={name() !== t("switch.name")}
            active={isOn()}
            count={entities().length}
          />
          <Widget.Hero value={lines().hero} />
        </Widget.Content>
      </Show>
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
          title: "Living Room Fan",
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
          title: "Coffee Machine",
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
          title: "Switches",
        },
      },
    ],
  },
  settings,
  component: SwitchWidget,
});
