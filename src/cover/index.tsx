import {
  Button,
  ButtonGroup,
  buildDebugData,
  defineConfig,
  defineWidget,
  field,
  Icon,
  type Infer,
  useEntities,
  useService,
  useTranslation,
  useWidgetContext,
  useWidgetDialog,
  useWidgetEntityGroup,
  useWidgetGestures,
  Widget,
  type WidgetDebugData,
  WidgetDialog,
} from "@glasshome/widget-sdk";
import { createMemo, createSignal, onCleanup, Show } from "solid-js";
import { getCoverIcon, widgetDialogProps } from "../common";
import curtainStill from "../common/art/assets/cover-curtain.art";
import garageStill from "../common/art/assets/cover-garage.art";
import gateStrip from "../common/art/assets/cover-gate.strip";
import shutterStill from "../common/art/assets/cover-shutter.art";
import windowStill from "../common/art/assets/cover-window.art";
import { CoverArt, type CoverKind, type CoverStill } from "../common/art/cover";
import { ArtStrip } from "../common/art/strip";
import { coverJoinsBulk } from "../common/group";
import {
  getCoverCapabilities,
  getCoverMovement,
  getCoverPosition,
  isCoverFullyClosed,
  isCoverFullyOpen,
  isCoverOpen,
} from "./cover-entity";
import { CoverSheet, coverHasExtras } from "./sheet";
import { coverLines } from "./words";
import en from "./locales/en.json";

const configSchema = defineConfig({
  title: field.title(),
  entityIds: field.entities("cover"),
  art: field.choice(["device", "blind", "curtain", "shutter", "garage", "gate"], {
    title: "Cover picture",
    default: "device",
    labels: {
      device: "Match Home Assistant",
      blind: "Window blind",
      curtain: "Curtains",
      shutter: "Roller shutter",
      garage: "Garage door",
      gate: "Driveway gate",
    },
    icons: {
      device: "mdi:home-assistant",
      blind: "mdi:blinds",
      curtain: "mdi:curtains",
      shutter: "mdi:window-shutter",
      garage: "mdi:garage",
      gate: "mdi:gate",
    },
  }),
});
type CoverConfig = Infer<typeof configSchema>;

type CoverPicture = CoverKind | "gate";

const STILLS: Record<CoverKind, CoverStill> = {
  blind: windowStill,
  curtain: curtainStill,
  shutter: shutterStill,
  garage: garageStill,
};

const KIND_BY_DEVICE_CLASS: Partial<Record<string, CoverPicture>> = {
  curtain: "curtain",
  shutter: "shutter",
  garage: "garage",
  gate: "gate",
  door: "garage",
};

// Minimum slide travel (in slide units, range 200 across the widget) before
// a directional slide commits to open/close.
const DIRECTIONAL_SLIDE_THRESHOLD = 20;

function CoverWidget(props: { config: CoverConfig }) {
  const ctx = useWidgetContext();
  const tools = useTranslation();
  const { t } = tools;
  const { setShowDialog, openDialog, dialogProps } = useWidgetDialog();

  const entities = useEntities(() => props.config.entityIds);
  const { callService } = useService();

  const { emptyState, hasEntities, count } = useWidgetEntityGroup({
    entities,
    aggregationMode: () => "none",
    emptyStateConfig: {
      icon: <Icon icon="mdi:window-shutter" width={32} />,
      title: t("cover.empty.title"),
      message: t("cover.empty.message"),
    },
  });

  const primary = createMemo(() => entities()[0]);
  const entityIds = () => entities().map((e) => e.id);

  const position = createMemo(() => getCoverPosition(primary()));
  const supportsPosition = createMemo(() => {
    const first = primary();
    return !!first && getCoverCapabilities(first).canSetPosition && position() !== null;
  });

  const [slidePosition, setSlidePosition] = createSignal<number | null>(null);
  const [slideDelta, setSlideDelta] = createSignal(0);

  const displayPosition = createMemo(() => slidePosition() ?? position());

  const isOpen = createMemo(() => entities().some(isCoverOpen));
  const openCount = createMemo(() => entities().filter(isCoverOpen).length);

  const fillValue = createMemo(() => displayPosition() ?? (isOpen() ? 100 : 0));

  const iconName = createMemo(() => getCoverIcon(isOpen(), primary()?.deviceClass ?? null));

  const name = () =>
    props.config.title ||
    entities()
      .map((e) => e.friendlyName)
      .join(", ") ||
    t("cover.name");
  const stillKind = (): CoverKind | undefined => {
    const kind = artKind();
    return kind === "gate" ? undefined : kind;
  };
  const artKind = (): CoverPicture => {
    const art = props.config.art;
    if (art !== "device") return art;
    return KIND_BY_DEVICE_CLASS[primary()?.deviceClass ?? ""] ?? "blind";
  };
  const movement = createMemo(() => getCoverMovement(entities()));
  const lines = createMemo(() =>
    coverLines(tools, {
      sample: primary(),
      sliding: slidePosition(),
      position: position(),
      isOpen: isOpen(),
      movement: movement(),
      count: count(),
      openCount: openCount(),
    }),
  );

  const sideways = () => artKind() === "curtain" || artKind() === "gate";
  const caps = createMemo(() => entities().map(getCoverCapabilities));
  const canOpen = () => caps().some((c) => c.canOpen);
  const canClose = () => caps().some((c) => c.canClose);
  const canStop = () => caps().some((c) => c.canStop);
  const allOpen = () => !movement() && entities().every(isCoverFullyOpen);
  const allClosed = () => !movement() && entities().every(isCoverFullyClosed);

  let slideDebounce: ReturnType<typeof setTimeout> | undefined;

  const handlePositionSlide = (value: number) => {
    setSlidePosition(value);
    clearTimeout(slideDebounce);
    slideDebounce = setTimeout(() => {
      const targets = entities()
        .filter((e) => getCoverCapabilities(e).canSetPosition)
        .map((e) => e.id);
      if (targets.length > 0) {
        void callService(
          "cover",
          "set_cover_position",
          { position: value },
          { entity_id: targets },
        );
      }
      setSlidePosition(null);
    }, 300);
  };

  const handleDirectionalSlide = (delta: number) => {
    setSlideDelta(delta);
    clearTimeout(slideDebounce);
    slideDebounce = setTimeout(() => {
      const targets = entityIds();
      if (Math.abs(delta) >= DIRECTIONAL_SLIDE_THRESHOLD && targets.length > 0) {
        void callService(
          "cover",
          delta > 0 ? "open_cover" : "close_cover",
          {},
          { entity_id: targets },
        );
      }
      setSlideDelta(0);
    }, 250);
  };

  const actsInBulk = () => count() <= 1 || entities().every(coverJoinsBulk);

  // One cover: cover.toggle, which also stops a moving one. A group moves together, towards closed while any is open.
  const handleTap = () => {
    if (!actsInBulk()) {
      openDialog();
      return;
    }
    const targets = entityIds();
    if (targets.length === 0) return;
    if (count() === 1) void callService("cover", "toggle", {}, { entity_id: targets });
    else
      void callService(
        "cover",
        isOpen() ? "close_cover" : "open_cover",
        {},
        { entity_id: targets },
      );
  };

  const extras = createMemo(() => coverHasExtras(entities()));

  // A stray scroll wheel turn never moves a door or a shutter.
  const gestures = useWidgetGestures(() => ({
    tap: handleTap,
    slide: !actsInBulk()
      ? undefined
      : supportsPosition()
        ? {
            value: displayPosition() ?? 0,
            onChange: handlePositionSlide,
            min: 0,
            max: 100,
            scrollWheelStep: 0,
            orientation: "auto" as const,
          }
        : {
            value: slideDelta(),
            onChange: handleDirectionalSlide,
            min: -100,
            max: 100,
            scrollWheelStep: 0,
            orientation: "auto" as const,
          },
  }));
  onCleanup(() => {
    gestures.dispose();
    clearTimeout(slideDebounce);
  });

  const debugData = createMemo<WidgetDebugData | undefined>(() => {
    const ents = entities();
    if (ents.length === 0) return undefined;
    return buildDebugData(props.config as unknown as Record<string, unknown>, ents, {
      position: position(),
      capabilities: getCoverCapabilities(primary()),
      supportsPosition: supportsPosition(),
    });
  });

  return (
    <>
      <Widget
        gestures={gestures}
        variant="classic-glass"
        tone={isOpen() ? "info" : "neutral"}
        emptyState={emptyState()}
      >
        <Show when={hasEntities()}>
          <Widget.SliderFill value={fillValue()} isDragging={slidePosition() !== null} />
          <Widget.Content>
            <Widget.Glyph icon={iconName()} />
            <Widget.Head
              icon={iconName()}
              eyebrow={lines().eyebrow}
              name={name()}
              homeName={name() !== t("cover.name")}
              active={isOpen()}
              count={entities().length}
            />
            <Widget.Hero
              value={lines().hero}
              unit={typeof lines().hero === "number" ? "%" : undefined}
              art={
                <Show
                  when={stillKind()}
                  keyed
                  fallback={<ArtStrip strip={gateStrip} end={fillValue() > 50} />}
                >
                  {(kind) => (
                    <CoverArt kind={kind} still={STILLS[kind]} closed={100 - fillValue()} />
                  )}
                </Show>
              }
            />
            <Show when={actsInBulk()}>
              <Widget.Controls>
                <ButtonGroup
                  aria-label={t("cover.controls.label")}
                  class="glasshome-widget-stepper"
                >
                  <Show when={canOpen()}>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={t("cover.controls.open")}
                      class="glasshome-widget-control"
                      disabled={allOpen()}
                      onClick={() =>
                        callService("cover", "open_cover", {}, { entity_id: entityIds() })
                      }
                    >
                      <Icon
                        icon={sideways() ? "mdi:arrow-expand-horizontal" : "mdi:arrow-up"}
                        width="1em"
                        height="1em"
                      />
                    </Button>
                  </Show>
                  <Show when={canStop()}>
                    <Widget.Action
                      icon="mdi:stop"
                      aria-label={t("cover.controls.stop")}
                      run={() => callService("cover", "stop_cover", {}, { entity_id: entityIds() })}
                    />
                  </Show>
                  <Show when={canClose()}>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={t("cover.controls.close")}
                      class="glasshome-widget-control"
                      disabled={allClosed()}
                      onClick={() =>
                        callService("cover", "close_cover", {}, { entity_id: entityIds() })
                      }
                    >
                      <Icon
                        icon={sideways() ? "mdi:arrow-collapse-horizontal" : "mdi:arrow-down"}
                        width="1em"
                        height="1em"
                      />
                    </Button>
                  </Show>
                </ButtonGroup>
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
        {...(extras() ? { sheet: () => <CoverSheet entities={entities()} name={name()} /> } : {})}
        tile={{ icon: iconName(), tone: isOpen() ? "var(--tone-info)" : undefined }}
        debugData={debugData()}
      />
    </>
  );
}

export default defineWidget<CoverConfig>({
  messages: en,
  manifest: {
    name: "Cover",
    description: "Control covers, blinds, and shutters",
    icon: "mdi:window-shutter",
    minSize: { w: 1, h: 1 },
    maxSize: { w: 8, h: 8 },
    configVersion: 2,
    sdkVersion: "^1.0.0",
    examples: [
      {
        label: "Blind",
        size: { w: 2, h: 2 },
        config: { entityIds: ["cover.living_room_blinds"], title: "Living Room", art: "blind" },
      },
      {
        label: "Curtains closed",
        size: { w: 3, h: 2 },
        config: { entityIds: ["cover.bedroom_curtains"], title: "Bedroom", art: "curtain" },
      },
      {
        label: "Shutter half open",
        size: { w: 2, h: 2 },
        config: { entityIds: ["cover.living_room_shutters"], title: "Living Room", art: "shutter" },
      },
      {
        label: "Garage door",
        size: { w: 3, h: 3 },
        config: { entityIds: ["cover.garage_door"], title: "Garage", art: "garage" },
      },
      {
        label: "Blind open",
        size: { w: 3, h: 3 },
        config: { entityIds: ["cover.kitchen_blinds"], title: "Kitchen", art: "blind" },
      },
      {
        label: "Gate open",
        size: { w: 2, h: 2 },
        config: { entityIds: ["cover.driveway_gate"], title: "Driveway", art: "gate" },
      },
      {
        label: "Blinds",
        size: { w: 3, h: 2 },
        config: {
          entityIds: ["cover.living_room_blinds", "cover.bedroom_curtains"],
          title: "Blinds",
          art: "blind",
        },
      },
    ],
  },
  configSchema,
  component: CoverWidget,
});
