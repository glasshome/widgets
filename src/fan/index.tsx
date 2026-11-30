import {
  buildDebugData,
  defineConfig,
  defineWidget,
  field,
  Icon,
  type Infer,
  isEntityActive,
  useEntities,
  useEntityCommand,
  useService,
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
  const { callService, turnOn, turnOff } = useService();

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
    return ents.length > 0 && ents.some((e) => isEntityActive(e));
  });
  const activeCount = createMemo(() => entities().filter((e) => isEntityActive(e)).length);
  const isUnavailable = createMemo(() => {
    const state = firstEntity()?.state;
    return count() === 1 && (state === "unavailable" || state === "unknown");
  });

  // Fans without SET_SPEED expose neither percentage nor percentage_step.
  const supportsSpeed = createMemo(() => {
    const a = firstEntity()?.attributes;
    return a?.percentage !== undefined || a?.percentage_step !== undefined;
  });

  // A stepless fan reports a 1% step, too fine for a notch; it keeps the 5% default.
  const speedStep = createMemo(() => {
    const step = firstEntity()?.attributes?.percentage_step;
    return typeof step === "number" && step > 5 ? step : undefined;
  });

  const serverPercentage = createMemo(() => {
    const first = firstEntity();
    if (first?.state !== "on") return 0;
    const pct = first.attributes?.percentage as number | undefined;
    return pct ?? 100;
  });

  const speed = useEntityCommand<number>({
    reported: serverPercentage,
    send: (value) =>
      Promise.all(
        entities().map((e) =>
          callService(
            "fan",
            "set_percentage",
            { percentage: Math.round(value) },
            { entity_id: e.id },
          ),
        ),
      ),
    arrived: (reported, target) => {
      const step = firstEntity()?.attributes?.percentage_step as number | undefined;
      return Math.abs(reported - target) <= Math.max(1, (step ?? 0) / 2);
    },
  });
  const power = useEntityCommand<boolean>({
    reported: reportedOn,
    send: (on) => {
      const ids = entities().map((e) => e.id);
      return on ? turnOn(ids) : turnOff(ids);
    },
  });
  const uiPercentage = speed.value;
  const isDragging = speed.dragging;
  const isOn = power.value;

  let slideDebounce: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(slideDebounce));

  const handleSpeedSlide = (value: number) => {
    speed.hold(value);
    clearTimeout(slideDebounce);
    slideDebounce = setTimeout(() => void speed.run(value), 300);
  };

  const handleTap = async () => {
    if (entities().length === 0) return;
    await power.run(!isOn());
  };

  const extras = createMemo(() => fanHasExtras(entities()));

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
  const presets = createMemo(() =>
    ((firstEntity()?.attributes?.preset_modes as string[] | undefined) ?? []).slice(0, 3),
  );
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
      preset: firstEntity()?.attributes?.preset_mode as string | undefined,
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
                  value={firstEntity()?.attributes?.preset_mode as string}
                  options={presets().map((p) => ({
                    value: p,
                    icon: presetIcon(p),
                    label: presetWord(tools, firstEntity(), p, (raw) => raw),
                  }))}
                  onChange={(p) => {
                    for (const e of entities()) {
                      const offers = (e.attributes?.preset_modes as string[] | undefined) ?? [];
                      if (!offers.includes(p)) continue;
                      void callService(
                        "fan",
                        "set_preset_mode",
                        { preset_mode: p },
                        { entity_id: e.id },
                      );
                    }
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
