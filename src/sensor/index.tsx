import {
  buildDebugData,
  defineConfig,
  defineWidget,
  field,
  getEntityAttribute,
  Icon,
  type Infer,
  type SensorGroupResult,
  trackEntityHistory,
  untrackEntityHistory,
  useEntities,
  useEntityHistory,
  useTranslation,
  useWidgetContext,
  useWidgetDialog,
  useWidgetEntityGroup,
  Widget,
  type WidgetDebugData,
  WidgetDialog,
} from "@glasshome/widget-sdk";
import { createMemo, onCleanup, onMount, Show } from "solid-js";
import { getSensorIcon, widgetDialogProps } from "../common";
import { aggregateWord } from "../common/state-word";
import { SensorSheet } from "./sheet";
import { type SparklinePoint, TileSparkline } from "./sparkline";
import "./sensor.css";
import { formatSensorValue, plainTimeline, sampled, sensorClass } from "./utils";
import en from "./locales/en.json";

const configSchema = defineConfig({
  title: field.title(),
  entityIds: field.entities("sensor"),
  aggregationType: field.choice(["mean", "min", "max", "sum", "median"], {
    title: "Aggregation",
    default: "mean",
  }),
});
type SensorConfig = Infer<typeof configSchema>;

/** One point of the line per this many seconds: 120 across the day it draws. */
const SPARK_STEP_S = 720;

function SensorWidget(props: { config: SensorConfig }) {
  const ctx = useWidgetContext();
  const tools = useTranslation();
  const { t } = tools;
  const { setShowDialog, dialogProps } = useWidgetDialog();

  const entities = useEntities(() => props.config.entityIds);

  const primaryEntityId = () => props.config.entityIds[0];
  const historyData = useEntityHistory(() => primaryEntityId() ?? "");

  const historyFrom = Date.now() - 24 * 60 * 60 * 1000;
  onMount(() => {
    const id = primaryEntityId();
    if (id) trackEntityHistory(id, { startTime: new Date(historyFrom) }).catch(() => {});
  });
  onCleanup(() => {
    const id = primaryEntityId();
    if (id) untrackEntityHistory(id);
  });

  const dataPoints = createMemo<SparklinePoint[]>(() => {
    const timeline = historyData()?.timeline;
    return timeline ? sampled(plainTimeline(timeline), SPARK_STEP_S) : [];
  });

  const { emptyState, hasEntities, count, aggregatedData } = useWidgetEntityGroup({
    entities,
    aggregationMode: () => "sensor",
    sensorGroupType: () => props.config.aggregationType ?? "mean",
    emptyStateConfig: {
      icon: <Icon icon="mdi:eye" width={32} />,
      title: t("sensor.empty.title"),
      message: t("sensor.empty.message"),
    },
  });

  const deviceClass = createMemo(() => {
    const first = entities()[0];
    if (!first) return null;
    return first.deviceClass ?? getEntityAttribute<string>(first, "device_class") ?? null;
  });

  const iconName = createMemo(() => getSensorIcon(deviceClass()));

  const sensorData = createMemo(() => aggregatedData() as SensorGroupResult | undefined);

  const displayValue = createMemo(() => {
    const data = sensorData();
    if (!data) return "--";
    if (data.numericValue !== null) {
      return formatSensorValue(tools, data.numericValue, deviceClass());
    }
    return aggregateWord(tools, "sensor", entities()[0], data.state, {});
  });

  const displayUnit = createMemo(() => sensorData()?.unit ?? "");

  const subtitle = createMemo(() => {
    const total = count();
    if (total <= 1) return undefined;
    const data = sensorData();
    return data?.description ?? t("sensor.eyebrow.count", { count: total });
  });

  const name = () =>
    props.config.title ||
    entities()
      .map((e) => e.friendlyName)
      .join(", ") ||
    t("sensor.name");
  const eyebrow = () => {
    const sub = subtitle();
    if (sub) return sub;
    return sensorClass(tools, deviceClass());
  };

  const extras = () =>
    entities().length > 1 || !Number.isNaN(Number(entities()[0]?.state ?? Number.NaN));

  const debugData = createMemo<WidgetDebugData | undefined>(() => {
    const ents = entities();
    if (ents.length === 0) return undefined;
    return buildDebugData(props.config as unknown as Record<string, unknown>, ents, {
      aggregation: sensorData(),
    });
  });

  return (
    <>
      <Widget variant="classic-glass" tone="info" emptyState={emptyState()}>
        <Show when={hasEntities()}>
          <Widget.Content>
            <Widget.Glyph icon={iconName()} />
            <Widget.Head
              icon={iconName()}
              eyebrow={eyebrow()}
              name={name()}
              homeName={name() !== t("sensor.name")}
              count={entities().length}
            />
            <Widget.Hero value={displayValue()} unit={displayUnit() || undefined} />
            <Show when={entities().length === 1 && dataPoints().length >= 2}>
              <TileSparkline data={dataPoints()} from={historyFrom / 1000} />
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
        debugData={debugData()}
        {...(extras() ? { sheet: () => <SensorSheet entities={entities()} /> } : {})}
        tile={{ icon: iconName(), tone: "var(--tone-info)" }}
      />
    </>
  );
}

export default defineWidget<SensorConfig>({
  messages: en,
  manifest: {
    name: "Sensor",
    description: "Display sensor values with aggregation",
    icon: "mdi:eye",
    minSize: { w: 1, h: 1 },
    maxSize: { w: 8, h: 8 },
    sdkVersion: "^1.0.0",
    examples: [
      {
        label: "Outdoor",
        size: {
          w: 2,
          h: 1,
        },
        config: {
          entityIds: ["sensor.temperature_outdoor"],
          title: "Outside",
          aggregationType: "mean",
        },
      },
      {
        label: "Temperature",
        size: {
          w: 2,
          h: 2,
        },
        config: {
          entityIds: ["sensor.temperature_living"],
          title: "Living Room",
          aggregationType: "mean",
        },
      },
      {
        label: "Power",
        size: {
          w: 2,
          h: 2,
        },
        config: {
          entityIds: ["sensor.power_consumption"],
          title: "Power",
          aggregationType: "mean",
        },
      },
      {
        label: "Climate Sensors",
        size: {
          w: 2,
          h: 2,
        },
        config: {
          entityIds: [
            "sensor.temperature_living",
            "sensor.humidity_living",
            "sensor.temperature_outdoor",
          ],
          title: "Climate Sensors",
          aggregationType: "mean",
        },
      },
    ],
  },
  configSchema,
  component: SensorWidget,
});
