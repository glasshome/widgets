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
import { createMemo, createSignal, flush, onCleanup, Show } from "solid-js";
import { widgetDialogProps } from "../common";
import { fire, shownValue, useDrag } from "../common/command";
import pedestalArt from "./assets/fan-pedestal.webp";
import purifierArt from "./assets/fan-purifier.webp";
import "./fan.css";
import { FanSheet, fanHasExtras } from "./sheet";
import { fanLines, presetWord } from "./words";
import en from "./locales/en.json";

const PRESET_ICONS: Record<string, string> = {
  auto: "mdi:fan-auto",
  sleep: "mdi:power-sleep",
  eco: "mdi:leaf",
  nature: "mdi:weather-windy",
  normal: "mdi:fan",
  turbo: "mdi:fan-plus",
  boost: "mdi:fan-plus",
  smart: "mdi:brain",
};

const configSchema = defineConfig({
  title: field.title(),
  entityIds: field.entities("fan"),
  art: field.choice(["pedestal", "purifier"], {
    title: "Fan picture",
    default: "pedestal",
    labels: { pedestal: "Standing fan", purifier: "Air purifier" },
    icons: { pedestal: "mdi:fan", purifier: "mdi:air-purifier" },
  }),
});
type FanConfig = Infer<typeof configSchema>;

function FanWidget(props: { config: FanConfig }) {
  const ctx = useWidgetContext();
  const tools = useTranslation();
  const { t } = tools;
  const { setShowDialog, dialogProps } = useWidgetDialog();

  const entities = useEntities(() => props.config.entityIds);

  const { emptyState, hasEntities, count } = useWidgetEntityGroup({
    entities,
    aggregationMode: () => "switch",
    emptyStateConfig: {
      icon: <Icon icon="mdi:fan" width={32} />,
      title: t("fan.empty.title"),
      message: t("fan.empty.message"),
    },
  });

  const firstEntity = createMemo(() => entities()[0]);
  const reportedOn = createMemo(() => {
    const ents = entities();
    return ents.length > 0 && ents.some((e) => e.on);
  });
  const activeCount = createMemo(() => entities().filter((e) => e.on).length);
  const isUnavailable = createMemo(() => {
    return count() === 1 && firstEntity()?.state === null;
  });

  const supportsSpeed = createMemo(() => firstEntity()?.can.level === true);

  // A stepless fan reports a 1% step, too fine for a notch; it keeps the 5% default.
  const speedStep = createMemo(() => {
    const step = firstEntity()?.range.level?.step;
    return step !== undefined && step > 5 ? step : undefined;
  });

  const serverPercentage = createMemo(() => {
    const first = firstEntity();
    if (first?.state !== "on") return 0;
    return first.level ?? 100;
  });

  const level = useEntityCommand(entities, "level");
  const power = useEntityCommand(entities, "power");
  const speed = useDrag(level, serverPercentage);
  const uiPercentage = () => speed.value() ?? 0;
  const isDragging = speed.dragging;
  const shownOn = shownValue(power, reportedOn);
  const isOn = () => shownOn() ?? false;

  let slideDebounce: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(slideDebounce));

  const handleSpeedSlide = (value: number) => {
    speed.hold(value);
    clearTimeout(slideDebounce);
    slideDebounce = setTimeout(() => void speed.run(Math.round(value)), 300);
  };

  const handleTap = () => {
    if (entities().length === 0) return;
    fire(power.run(!isOn()));
  };

  const extras = createMemo(() => fanHasExtras(entities()));

  const [picked, setPicked] = createSignal<string>();
  const preset = useEntityCommand(
    () => entities().filter((e) => (e.options.preset ?? []).includes(picked() ?? "")),
    "preset",
  );

  const gestures = useWidgetGestures(() => ({
    tap: handleTap,
    ...(supportsSpeed()
      ? {
          slide: {
            value: uiPercentage(),
            onChange: handleSpeedSlide,
            min: 0,
            max: 100,
            scrollWheelStep: speedStep(),
            orientation: "auto" as const,
            activationDelay: 0,
          },
        }
      : {}),
  }));
  onCleanup(gestures.dispose);

  const name = () =>
    props.config.title ||
    entities()
      .map((e) => e.friendlyName)
      .join(", ") ||
    t("fan.name");
  const presets = createMemo(() => (firstEntity()?.options.preset ?? []).slice(0, 3));
  const presetIcon = (p: string) => PRESET_ICONS[p.toLowerCase()] ?? "mdi:fan";
  const lines = createMemo(() =>
    fanLines(tools, {
      sample: firstEntity(),
      isOn: isOn(),
      isUnavailable: isUnavailable(),
      supportsSpeed: supportsSpeed(),
      percentage: uiPercentage(),
      count: count(),
      activeCount: activeCount(),
      preset: firstEntity()?.preset,
    }),
  );

  const debugData = createMemo<WidgetDebugData | undefined>(() => {
    const ents = entities();
    if (ents.length === 0) return undefined;
    return buildDebugData(props.config as unknown as Record<string, unknown>, ents, {
      uiPercentage: uiPercentage(),
    });
  });

  return (
    <>
      <Widget
        gestures={gestures}
        variant="classic-glass"
        tone={isOn() ? "success" : "neutral"}
        emptyState={emptyState()}
        class={isDragging() ? "duration-0" : undefined}
      >
        <Show when={hasEntities()}>
          <Show when={supportsSpeed()}>
            <WidgetSliderFill value={uiPercentage()} isDragging={isDragging()} />
          </Show>
          <Widget.Content>
            <Widget.Glyph icon={isOn() ? "mdi:fan" : "mdi:fan-off"} />
            <Widget.Head
              icon={isOn() ? "mdi:fan" : "mdi:fan-off"}
              eyebrow={lines().eyebrow}
              name={name()}
              homeName={name() !== t("fan.name")}
              active={isOn()}
              count={entities().length}
            />
            <Widget.Hero
              value={lines().hero}
              unit={isOn() && supportsSpeed() && count() === 1 ? "%" : undefined}
              art={
                <img
                  src={props.config.art === "purifier" ? purifierArt : pedestalArt}
                  alt=""
                  class="fan-object"
                  data-on={isOn() ? "true" : undefined}
                />
              }
            />
            <Show when={presets().length > 0}>
              <Widget.Controls>
                <Widget.Choice
                  label={t("fan.preset.label")}
                  tone="var(--widget-color)"
                  value={firstEntity()?.preset ?? ""}
                  options={presets().map((p) => ({
                    value: p,
                    icon: presetIcon(p),
                    label: presetWord(tools, firstEntity(), p, (raw) => raw),
                  }))}
                  onChange={(p) => {
                    setPicked(p);
                    flush();
                    fire(preset.run(p));
                  }}
                />
              </Widget.Controls>
            </Show>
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
        {...(extras()
          ? {
              sheet: () => <FanSheet entities={entities()} name={name()} presetIcon={presetIcon} />,
            }
          : {})}
        tile={{
          icon: isOn() ? "mdi:fan" : "mdi:fan-off",
          tone: isOn() ? "var(--tone-success)" : undefined,
        }}
        debugData={debugData()}
      />
    </>
  );
}

export default defineWidget<FanConfig>({
  messages: en,
  manifest: {
    name: "Fan",
    description: "Fan control with speed, presets, oscillation, and direction",
    icon: "mdi:fan",
    configVersion: 1,
    minSize: { w: 1, h: 1 },
    maxSize: { w: 8, h: 8 },
    sdkVersion: "^2.0.0",
    examples: [
      {
        label: "Ceiling fan",
        size: { w: 2, h: 2 },
        config: { entityIds: ["fan.bedroom_ceiling"], title: "Bedroom Fan", art: "pedestal" },
      },
      {
        label: "Purifier",
        size: { w: 2, h: 2 },
        config: { entityIds: ["fan.air_purifier"], art: "purifier" },
      },
      {
        label: "Fans",
        size: { w: 3, h: 2 },
        config: {
          entityIds: ["fan.bedroom_ceiling", "fan.air_purifier"],
          title: "Fans",
          art: "pedestal",
        },
      },
      {
        label: "Compact",
        size: { w: 1, h: 1 },
        config: { entityIds: ["fan.bedroom_ceiling"], title: "Bedroom Fan", art: "pedestal" },
      },
      {
        label: "Large purifier",
        size: { w: 4, h: 4 },
        config: { entityIds: ["fan.air_purifier"], art: "purifier" },
      },
    ],
  },
  configSchema,
  component: FanWidget,
});
