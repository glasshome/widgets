import {
  defineWidget,
  type EntityView,
  field,
  useEntityCommand,
  useHome,
  useTranslation,
  useWidget,
  Widget,
  type WidgetProps,
} from "@glasshome/widget-sdk";
import { createMemo, createSignal, onSettled, Show } from "solid-js";
import { fire } from "../common/command";
import { ROOM_PRESETS } from "../common/art/room";
import { AreaContent } from "./area-content";
import { AreaSheet } from "./sheet";
import {
  calculateMetrics,
  excludeEntities,
  groupEntitiesByDomain,
  HIDEABLE_DOMAINS,
  NO_EXCLUSIONS,
} from "./utils";
import { dropTitle } from "../common/drop-title";
import { type AreaAction, WARM } from "./words";

const settings = {
  areaId: field.area(),
  image: field.image({
    title: "Photo",
    description: "A room picture, or a photo of your own.",
    presets: ROOM_PRESETS,
  }),
  exclude: field.group(
    {
      domains: field.choices(HIDEABLE_DOMAINS, {
        title: "Hide whole groups",
        description: "Leave every one of these out of the room.",
        labels: {
          light: "Lights",
          switch: "Switches",
          cover: "Blinds and doors",
          climate: "Thermostats",
          sensor: "Sensors",
          binary_sensor: "Door and motion sensors",
        },
      }),
      lights: field.entities("light", { title: "Ignore lights" }),
      switches: field.entities("switch", { title: "Ignore switches" }),
      covers: field.entities("cover", { title: "Ignore blinds and doors" }),
      climate: field.entities("climate", { title: "Ignore thermostats" }),
      sensors: field.entities("sensor", { title: "Ignore sensors" }),
      binarySensors: field.entities("binary_sensor", { title: "Ignore door and motion sensors" }),
    },
    { title: "Exclude" },
  ),
};
function AreaWidget(props: WidgetProps<typeof settings>) {
  const { t } = useTranslation();
  const widget = useWidget();

  const home = useHome();
  const area = () => home().area(props.config.areaId ?? "");
  const visibleArea = createMemo(() => {
    const a = area();
    if (!a) return undefined;
    const { entities, ...rest } = a;
    return { ...rest, entities: excludeEntities(entities, props.config.exclude) };
  });

  const groups = createMemo(() => groupEntitiesByDomain(visibleArea()?.entities ?? []));

  const metrics = createMemo(() => calculateMetrics(groups(), visibleArea()));
  const isActive = createMemo(() => metrics().lightsOn > 0);

  const [entry, setEntry] = createSignal<string>();
  const openOn = (thermostat?: string) => {
    setEntry(thermostat);
    widget.openSheet();
  };

  const live = (list: () => readonly EntityView[]) => () => list().filter((e) => e.state !== null);
  const lights = useEntityCommand(
    live(() => groups().lights),
    "power",
  );
  const switches = useEntityCommand(
    live(() => groups().switches),
    "power",
  );
  const covers = useEntityCommand(
    live(() => groups().covers),
    "open",
  );
  const RUN: Record<"lights" | "covers" | "switches", () => Promise<void>> = {
    lights: () => lights.run(!isActive()),
    covers: () => covers.run(metrics().coversOpen === 0),
    switches: () => switches.run(!groups().switches.some((s) => s.state === "on")),
  };

  const onAction = (action: AreaAction) => {
    if (action === "climate") return openOn(groups().climate[0]?.id);
    if (action === "doors") return openOn();
    fire(RUN[action]());
  };

  return (
    <Widget
      sheet={() => {
        onSettled(() => () => setEntry(undefined));
        return (
          <Show when={visibleArea()}>
            {(a) => <AreaSheet area={a()} metrics={metrics()} entry={entry()} />}
          </Show>
        );
      }}
      debug={{
        metrics: metrics(),
        groups: {
          lights: groups().lights.length,
          switches: groups().switches.length,
          covers: groups().covers.length,
          doors: groups().doors.length,
          climate: groups().climate.length,
          sensors: groups().sensors.length,
          binarySensors: groups().binarySensors.length,
        },
      }}
      tone={WARM}
      empty={
        !props.config.areaId
          ? true
          : area() === undefined
            ? { title: t("missing.title") }
            : undefined
      }
    >
      <Show when={area()}>
        <AreaContent
          metrics={metrics()}
          groups={groups()}
          areaIcon={area()?.icon}
          picture={area()?.picture}
          image={props.config.image}
          onAction={onAction}
          onMore={() => openOn()}
        />
      </Show>
    </Widget>
  );
}

export default defineWidget({
  manifest: {
    description: "A room at a glance: its picture, its temperature, and what is on or open",
    icon: "mdi:home-floor-1",
    minSize: { w: 2, h: 2 },
    maxSize: { w: 8, h: 8 },
    defaultSize: { w: 3, h: 3 },
    capabilities: [
      { domain: "light", access: "control" },
      { domain: "switch", access: "control" },
      { domain: "input_boolean", access: "control" },
      { domain: "cover", access: "control" },
      { domain: "lock", access: "control" },
      { domain: "climate", access: "control" },
      { domain: "fan", access: "control" },
      { domain: "humidifier", access: "control" },
      { domain: "media_player", access: "control" },
      { domain: "scene", access: "control" },
    ],
    examples: [
      {
        label: "Living Room",
        size: { w: 3, h: 3 },
        config: {
          areaId: "living_room",
          image: "preset:living",
          exclude: NO_EXCLUSIONS,
        },
      },
      {
        label: "Bedroom",
        size: { w: 3, h: 3 },
        config: { areaId: "bedroom", image: "preset:bedroom", exclude: NO_EXCLUSIONS },
      },
      {
        label: "Kitchen",
        size: { w: 3, h: 3 },
        config: { areaId: "kitchen", image: "preset:kitchen", exclude: NO_EXCLUSIONS },
      },
      {
        label: "Entry",
        size: { w: 3, h: 3 },
        config: { areaId: "entry", image: "preset:hallway", exclude: NO_EXCLUSIONS },
      },
      {
        label: "Garage",
        size: { w: 3, h: 3 },
        config: { areaId: "garage", image: "preset:garage", exclude: NO_EXCLUSIONS },
      },
      {
        label: "Small",
        size: { w: 2, h: 2 },
        config: {
          areaId: "living_room",
          image: "preset:living",
          exclude: NO_EXCLUSIONS,
        },
      },
      {
        label: "Wide",
        size: { w: 4, h: 2 },
        config: { areaId: "bedroom", image: "preset:bedroom", exclude: NO_EXCLUSIONS },
      },
      {
        label: "Large",
        size: { w: 6, h: 4 },
        config: { areaId: "kitchen", image: "preset:kitchen", exclude: NO_EXCLUSIONS },
      },
      {
        label: "Plain glass",
        size: { w: 3, h: 2 },
        config: { areaId: "entry", exclude: NO_EXCLUSIONS },
      },
      {
        label: "Garage at night",
        size: { w: 3, h: 3 },
        at: "2026-06-21T23:00:00Z",
        state: { "cover.garage_door": "open", "light.garage_ceiling": "on" },
        config: { areaId: "garage", image: "preset:garage", exclude: NO_EXCLUSIONS },
      },
      {
        label: "Living room, evening",
        size: { w: 3, h: 3 },
        at: "2026-06-21T21:30:00Z",
        state: {
          "cover.living_room_blinds": "closed",
          "cover.living_room_shutters": "closed",
          "light.living_room_main": "on",
        },
        config: { areaId: "living_room", image: "preset:living", exclude: NO_EXCLUSIONS },
      },
    ],
  },
  settings,
  migrate: { 2: (config) => config, 3: dropTitle },
  component: AreaWidget,
});
