import {
  defineWidget,
  field,
  useEntities,
  useEntityCommand,
  useTranslation,
  Widget,
  type WidgetProps,
} from "@glasshome/widget-sdk";
import { createMemo, Show } from "solid-js";
import { fire, shownValue } from "../common/command";
import { LampArt } from "../common/art/lamp";
import { LAMP_ICONS, LAMP_KINDS, LAMP_LABELS } from "../common/art/lamp-kinds";
import { LightSheet, lightHasExtras } from "./sheet";
import { hsToCSS } from "./utils";
import { lightLines } from "./words";
import en from "./locales/en.json";

const settings = {
  title: field.title(),
  entityIds: field.entities("light"),
  lamp: field.choice(LAMP_KINDS, {
    title: "Lamp picture",
    default: "table",
    labels: LAMP_LABELS,
    icons: LAMP_ICONS,
  }),
};
function LightWidget(props: WidgetProps<typeof settings>) {
  const tools = useTranslation();
  const { t } = tools;

  const entities = useEntities(() => props.config.entityIds);

  const count = () => entities().length;

  const reportedOn = createMemo(() => {
    const ents = entities();
    return ents.length > 0 && ents.some((e) => e.on);
  });

  const serverBrightness = createMemo(() => {
    const lit = entities().filter((e) => e.state === "on");
    if (lit.length === 0) return 0;
    return Math.round(lit.reduce((sum, e) => sum + (e.level ?? 100), 0) / lit.length);
  });

  const level = useEntityCommand(entities, "level");
  const power = useEntityCommand(entities, "power");
  const brightness = shownValue(level, serverBrightness);
  const uiBrightness = () => brightness() ?? 0;
  const isDragging = level.dragging;
  const shownOn = shownValue(power, reportedOn);
  const isOn = () => shownOn() ?? false;

  // A tap that turns a light on shows it on before Home Assistant reports the level it restores.
  const showsLevel = () => uiBrightness() > 0 || level.busy() || isDragging();

  const handleTap = () => {
    if (entities().length === 0) return;
    fire(power.run(!isOn()));
  };

  const extras = createMemo(() => lightHasExtras(entities()));

  const vividColor = createMemo(() => {
    const first = entities().find((e) => e.on) ?? entities()[0];
    return first?.color ? hsToCSS([first.color.h, first.color.s]) : "oklch(0.86 0.12 80)";
  });

  const activeCount = createMemo(() => entities().filter((e) => e.on).length);

  const name = () =>
    props.config.title ||
    entities()
      .map((e) => e.friendlyName)
      .join(", ") ||
    t("light.name");

  const lines = createMemo(() =>
    lightLines(tools, {
      sample: entities()[0],
      isOn: isOn(),
      brightness: uiBrightness(),
      showsLevel: showsLevel(),
      count: count(),
      activeCount: activeCount(),
    }),
  );

  return (
    <Widget
      empty={entities().length === 0}
      sheet={extras() ? (scope) => <LightSheet entities={scope()} /> : undefined}
      debug={{ uiBrightness: uiBrightness() }}
      tap={handleTap}
      slide={level}
      slideFill={false}
      tone={isOn() ? vividColor() : "neutral"}
      class={isDragging() ? "duration-0" : undefined}
    >
      <Show when={count() > 0}>
        <Widget.SliderFill value={uiBrightness()} isDragging={isDragging()} />
        <Widget.Head
          icon={isOn() ? "mdi:lightbulb" : "mdi:lightbulb-outline"}
          eyebrow={lines().eyebrow}
          name={name()}
          homeName={name() !== t("light.name")}
          active={isOn()}
          count={count()}
        />
        <Widget.Hero
          value={lines().hero}
          unit={isOn() && showsLevel() ? "%" : undefined}
          art={
            <LampArt
              kind={props.config.lamp}
              on={isOn()}
              brightness={uiBrightness()}
              color={vividColor()}
            />
          }
        />
      </Show>
    </Widget>
  );
}

export default defineWidget({
  messages: en,
  manifest: {
    name: "Light",
    description: "Light control with brightness, color, and temperature",
    icon: "mdi:lightbulb",
    minSize: { w: 1, h: 1 },
    maxSize: { w: 8, h: 8 },
    examples: [
      {
        label: "Single light",
        size: { w: 2, h: 2 },
        config: { title: "Reading Lamp", entityIds: ["light.bedroom_ceiling"], lamp: "desk" },
      },
      {
        label: "Room group",
        size: { w: 3, h: 2 },
        config: {
          title: "Living Room",
          entityIds: ["light.living_room_main", "light.kitchen_counter", "light.hallway"],
          lamp: "floor",
        },
      },
      {
        label: "Color",
        size: { w: 2, h: 2 },
        config: { title: "Studio", entityIds: ["light.studio_rgb"], lamp: "bulb" },
      },
      {
        label: "Colorful group",
        size: { w: 3, h: 2 },
        config: {
          title: "Party Mode",
          entityIds: ["light.studio_rgb", "light.desk_rgb", "light.hallway"],
          lamp: "mushroom",
        },
      },
      {
        label: "Off",
        size: { w: 2, h: 2 },
        config: { title: "Kitchen", entityIds: ["light.kitchen_counter"], lamp: "pendant" },
      },
    ],
  },
  settings,
  component: LightWidget,
});
