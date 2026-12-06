import {
  byDomain,
  defineWidget,
  Icon,
  useEntities,
  useHome,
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
import { createMemo, Show } from "solid-js";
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
  const home = useHome();
  const area = () => home().area(areaId());
  // A chip that names its own entities means those, wherever they are; the
  // widget's Where only narrows a chip that counts a whole domain.
  const idsFor = (chip: HeaderChip): string[] => {
    const domain = WATCH_DOMAIN[chip.shows];
    if (!domain) return "entityId" in chip ? chip.entityId : [];
    const only = "only" in chip ? chip.only : [];
    if (only.length > 0) return only;
    return areaId() ? (area()?.entityIds ?? []) : (byDomain()[domain] ?? []);
  };

  const views = useEntities(() => [...new Set(props.config.chips.flatMap(idsFor))]);

  const snapshot = (chip: HeaderChip): EntitySnapshot[] => {
    const byId = new Map(views().map((view) => [view.id, view]));
    return idsFor(chip).flatMap((id) => {
      const e = byId.get(id);
      if (!e) return [];
      return [
        {
          id,
          state: e.state,
          offline: e.reach === "offline",
          name: e.friendlyName,
          unit: e.unitOfMeasurement ?? undefined,
          icon: e.icon ?? undefined,
          deviceClass: e.deviceClass ?? undefined,
        },
      ];
    });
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
