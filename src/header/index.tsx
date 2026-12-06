import {
  defineWidget,
  Icon,
  useEntities,
  useService,
  useTranslation,
  useWidgetContext,
  useWidgetDashboard,
  useWidgetDialog,
  useWidgetDimensions,
  useWidgetViewer,
  Widget,
  WidgetDialog,
  WidgetIcon,
} from "@glasshome/widget-sdk";
import type { Kind } from "@glasshome/widget-contract";
import { createMemo, mapArray, Show } from "solid-js";
import { widgetDialogProps } from "../common";
import { HeaderChips } from "./chips";
import { configSchema, type HeaderChip, type HeaderConfig } from "./config";
import { GreetingLine } from "./greeting-line";
import { type EntitySnapshot, needsArea, resolveChip, visibleCount, WATCH_DOMAIN } from "./items";
import "./header.css";
import en from "./locales/en.json";

function HeaderWidget(props: { config: HeaderConfig }) {
  const ctx = useWidgetContext();
  const dashboard = useWidgetDashboard();
  const viewer = useWidgetViewer();
  const { callService } = useService();
  const { setShowDialog, dialogProps } = useWidgetDialog();
  const tools = useTranslation();
  const { t } = tools;

  const areaId = createMemo(() => {
    const where = props.config.where;
    if (where.scope === "area") return where.areaId ?? "";
    if (where.scope === "dashboard") return dashboard().areaId ?? "";
    return "";
  });
  // A chip that names its own entities means those, wherever they are; the
  // widget's Where only narrows a chip that counts a whole kind.
  const namedIds = (chip: HeaderChip): string[] => {
    if (!WATCH_DOMAIN[chip.shows]) return "entityId" in chip ? chip.entityId : [];
    return "only" in chip ? chip.only : [];
  };
  const countsKind = (chip: HeaderChip, kind: Kind) =>
    WATCH_DOMAIN[chip.shows] === kind && namedIds(chip).length === 0;

  const named = useEntities(() => [...new Set(props.config.chips.flatMap(namedIds))]);
  const kinds = createMemo(
    () =>
      [...new Set(Object.values(WATCH_DOMAIN))].filter((kind) =>
        props.config.chips.some((chip) => countsKind(chip, kind)),
      ),
    { equals: (a, b) => a.length === b.length && a.every((kind, i) => kind === b[i]) },
  );
  const counted = mapArray(kinds, (kind) => ({
    kind,
    views: useEntities(() => ({ kind, area: areaId() || undefined })),
  }));

  const snapshot = (chip: HeaderChip): EntitySnapshot[] => {
    const kind = WATCH_DOMAIN[chip.shows];
    const ids = new Set(namedIds(chip));
    const views =
      kind && ids.size === 0
        ? (counted()
            .find((entry) => entry.kind === kind)
            ?.views() ?? [])
        : named();
    return views
      .filter((e) => ids.size === 0 || ids.has(e.id))
      .map((e) => ({
        id: e.id,
        state: e.state,
        offline: e.reach === "offline",
        name: e.friendlyName,
        unit: e.unitOfMeasurement ?? undefined,
        icon: e.icon ?? undefined,
        deviceClass: e.deviceClass ?? undefined,
      }));
  };

  const chips = createMemo(() => {
    if (needsArea(props.config.where)) return [];
    return props.config.chips.flatMap((chip) => {
      const r = resolveChip(chip as never, snapshot(chip), tools);
      return r ? [r] : [];
    });
  });

  const Chips = () => {
    const dimensions = useWidgetDimensions();
    const shown = createMemo(() =>
      chips().slice(0, visibleCount(dimensions().width, chips().length)),
    );
    return (
      <HeaderChips
        chips={shown()}
        run={(service, ids) =>
          void callService(service.domain, service.name, {}, { entity_id: ids })
        }
      />
    );
  };

  return (
    <>
      <Widget variant="classic-glass">
        <div class="header">
          <WidgetIcon
            icon={<Icon icon={props.config.icon || dashboard().icon || "mdi:view-dashboard"} />}
            class="header-icon"
          />
          <div class="header-text">
            <Show when={props.config.greeting}>
              <GreetingLine name={viewer().name} />
            </Show>
            <span class="header-title">
              {props.config.title || dashboard().name || t("header.title.fallback")}
            </span>
          </div>
          <Chips />
        </div>
      </Widget>
      <WidgetDialog
        {...widgetDialogProps}
        {...dialogProps}
        title={t("header.title")}
        maxWidth="lg"
        configSchema={configSchema}
        config={props.config}
        onConfigSave={(config) => {
          ctx.updateConfig(config);
          setShowDialog(false);
        }}
      />
    </>
  );
}

const DEFAULT_CHIPS: HeaderChip[] = [
  { shows: "lights", only: [] },
  { shows: "locks", only: [] },
];

export default defineWidget<HeaderConfig>({
  messages: en,
  manifest: {
    name: "Header",
    description:
      "Your dashboard's name, with chips for what is on, an entity to watch, or a scene to run",
    icon: "mdi:format-header-1",
    minSize: { w: 2, h: 1 },
    maxSize: { w: 16, h: 1 },
    defaultSize: { w: 6, h: 1 },
    sdkVersion: "^2.0.0",
    capabilities: [
      { domain: "light", access: "control" },
      { domain: "lock", access: "control" },
      { domain: "cover", access: "control" },
      { domain: "switch", access: "control" },
      { domain: "fan", access: "control" },
      { domain: "scene", access: "control" },
      { domain: "script", access: "control" },
      { domain: "sensor", access: "read" },
    ],
    examples: [
      {
        label: "Dashboard header",
        size: { w: 6, h: 1 },
        config: { greeting: true, where: { scope: "dashboard" }, chips: DEFAULT_CHIPS },
      },
      {
        label: "Section title",
        size: { w: 3, h: 1 },
        config: {
          title: "Upstairs",
          icon: "mdi:stairs-up",
          greeting: false,
          where: { scope: "dashboard" },
          chips: [],
        },
      },
    ],
  },
  configSchema,
  component: HeaderWidget,
});
