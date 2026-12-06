import {
  buildDebugData,
  defineConfig,
  defineWidget,
  field,
  Icon,
  type Infer,
  useEntities,
  useEntityCommand,
  useTranslation,
  useWidgetContext,
  useWidgetDialog,
  useWidgetEntityGroup,
  useWidgetGestures,
  Widget,
  type WidgetDebugData,
  WidgetDialog,
  WidgetSliderFill,
} from "@glasshome/widget-sdk";
import { createMemo, onCleanup, Show } from "solid-js";
import { widgetDialogProps } from "../common";
import { fire, shownValue, useDrag } from "../common/command";
import { LampArt } from "../common/art/lamp";
import { LAMP_ICONS, LAMP_KINDS, LAMP_LABELS } from "../common/art/lamp-kinds";
import { LightSheet, lightHasExtras } from "./sheet";
import { hsToCSS } from "./utils";
import { lightLines } from "./words";
import en from "./locales/en.json";

const configSchema = defineConfig({
  title: field.title(),
  entityIds: field.entities("light"),
  lamp: field.choice(LAMP_KINDS, {
    title: "Lamp picture",
    default: "table",
    labels: LAMP_LABELS,
    icons: LAMP_ICONS,
  }),
});
type LightConfig = Infer<typeof configSchema>;

function LightWidget(props: { config: LightConfig }) {
  const ctx = useWidgetContext();
  const tools = useTranslation();
  const { t } = tools;
  const { setShowDialog, dialogProps } = useWidgetDialog();

  const entities = useEntities(() => props.config.entityIds);

  const { emptyState, hasEntities, count, aggregatedData } = useWidgetEntityGroup({
    entities,
    aggregationMode: () => "light",
    emptyStateConfig: {
      icon: <Icon icon="mdi:lightbulb" width={32} />,
      title: t("light.empty.title"),
      message: t("light.empty.message"),
    },
  });

  const reportedOn = createMemo(() => {
    const ents = entities();
    return ents.length > 0 && ents.some((e) => e.on);
  });

  const lightData = createMemo(() => {
    const data = aggregatedData();
    return data && "brightnessPercent" in data ? data : undefined;
  });

  const serverBrightness = createMemo(() => {
    const data = lightData();
    if (data) return data.brightnessPercent;
    const first = entities()[0];
    if (first?.state !== "on") return 0;
    return first.level ?? 100;
  });

  const level = useEntityCommand(entities, "level");
  const power = useEntityCommand(entities, "power");
  const brightness = useDrag(level, serverBrightness);
  const uiBrightness = () => brightness.value() ?? 0;
  const isDragging = brightness.dragging;
  const shownOn = shownValue(power, reportedOn);
  const isOn = () => shownOn() ?? false;

  // A tap that turns a light on shows it on before Home Assistant reports the level it restores.
  const showsLevel = () => uiBrightness() > 0 || level.busy() || isDragging();

  let slideDebounce: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(slideDebounce));

  const handleBrightnessSlide = (value: number) => {
    brightness.hold(value);
    clearTimeout(slideDebounce);
    slideDebounce = setTimeout(() => void brightness.run(value), 300);
  };

  const handleTap = () => {
    if (entities().length === 0) return;
    fire(power.run(!isOn()));
  };

  const extras = createMemo(() => lightHasExtras(entities()));

  const gestures = useWidgetGestures(() => ({
    tap: handleTap,
    slide: {
      value: uiBrightness(),
      onChange: handleBrightnessSlide,
      min: 0,
      max: 100,
      orientation: "auto" as const,
      activationDelay: 0,
    },
  }));
  onCleanup(gestures.dispose);

  // Display color derived from current HS or color temp (only meaningful when on)
  const displayColor = createMemo(() => {
    const data = lightData();
    if (data?.color) return data.color;
    const first = entities()[0];
    if (!first) return "rgb(255, 200, 100)";
    return first.color ? hsToCSS([first.color.h, first.color.s]) : "rgb(255, 200, 100)";
  });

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

  const debugData = createMemo<WidgetDebugData | undefined>(() => {
    const ents = entities();
    if (ents.length === 0) return undefined;
    return buildDebugData(props.config as unknown as Record<string, unknown>, ents, {
      lightGroup: lightData(),
      uiBrightness: uiBrightness(),
    });
  });

  return (
    <>
      <Widget
        gestures={gestures}
        variant="classic-glass"
        tone="neutral"
        color={isOn() ? displayColor() : undefined}
        emptyState={emptyState()}
        class={isDragging() ? "duration-0" : undefined}
      >
        <Show when={hasEntities()}>
          <WidgetSliderFill value={uiBrightness()} isDragging={isDragging()} />
          <Widget.Content accent={isOn() ? vividColor() : undefined}>
            <Widget.Glyph icon={isOn() ? "mdi:lightbulb" : "mdi:lightbulb-outline"} />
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
          </Widget.Content>
        </Show>
      </Widget>
      <WidgetDialog
        {...widgetDialogProps}
        {...dialogProps}
        title={name()}
        maxWidth="lg"
        configSchema={configSchema}
        config={props.config}
        onConfigSave={(config) => {
          ctx.updateConfig(config);
          setShowDialog(false);
        }}
        {...(extras() ? { sheet: () => <LightSheet entities={entities()} name={name()} /> } : {})}
        tile={{
          icon: isOn() ? "mdi:lightbulb" : "mdi:lightbulb-outline",
          tone: isOn() ? vividColor() : undefined,
        }}
        debugData={debugData()}
      />
    </>
  );
}

export default defineWidget<LightConfig>({
  messages: en,
  manifest: {
    name: "Light",
    description: "Light control with brightness, color, and temperature",
    icon: "mdi:lightbulb",
    configVersion: 1,
    minSize: { w: 1, h: 1 },
    maxSize: { w: 8, h: 8 },
    sdkVersion: "^2.0.0",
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
  configSchema,
  component: LightWidget,
});
