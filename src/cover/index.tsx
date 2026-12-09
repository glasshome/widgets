import {
  defineWidget,
  type EntityCommand,
  field,
  useEntities,
  useEntityCommand,
  useTranslation,
  useWidget,
  Widget,
  type WidgetProps,
} from "@glasshome/widget-sdk";
import { createMemo, createSignal, Show } from "solid-js";
import { getCoverIcon } from "../common";
import { fire, shownValue } from "../common/command";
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
import { CoverSheet, coverHasSlats } from "./sheet";
import { coverLines } from "./words";
import { dropTitle } from "../common/drop-title";

const settings = {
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
};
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

/** Open, stop and close for a cover or a group that moves together. */
function CoverControls(props: {
  sideways: boolean;
  canOpen: boolean;
  canStop: boolean;
  canClose: boolean;
  allOpen: boolean;
  allClosed: boolean;
  open: EntityCommand<boolean>;
  stop: EntityCommand<undefined>;
}) {
  const { t } = useTranslation();
  return (
    <>
      <Show when={props.canOpen}>
        <Widget.Action
          icon={props.sideways ? "mdi:arrow-expand-horizontal" : "mdi:arrow-up"}
          aria-label={t("controls.open")}
          disabled={props.allOpen}
          run={() => props.open.run(true)}
        />
      </Show>
      <Show when={props.canStop}>
        <Widget.Action
          icon="mdi:stop"
          aria-label={t("controls.stop")}
          run={() => props.stop.run()}
        />
      </Show>
      <Show when={props.canClose}>
        <Widget.Action
          icon={props.sideways ? "mdi:arrow-collapse-horizontal" : "mdi:arrow-down"}
          aria-label={t("controls.close")}
          disabled={props.allClosed}
          run={() => props.open.run(false)}
        />
      </Show>
    </>
  );
}

function CoverWidget(props: WidgetProps<typeof settings>) {
  const tools = useTranslation();
  const widget = useWidget();

  const entities = useEntities(() => props.config.entityIds);

  const count = () => entities().length;

  const primary = createMemo(() => entities()[0]);
  const entityIds = () => entities().map((e) => e.id);

  const position = createMemo(() => getCoverPosition(primary()));
  const supportsPosition = createMemo(() => {
    const first = primary();
    return !!first && getCoverCapabilities(first).canSetPosition && position() !== null;
  });

  const [slideDelta, setSlideDelta] = createSignal(0);

  const positionCommand = useEntityCommand(
    () => entities().filter((e) => getCoverCapabilities(e).canSetPosition),
    "position",
  );
  const displayPosition = shownValue(positionCommand, position);
  const sliding = () =>
    positionCommand.dragging() || positionCommand.busy() ? (positionCommand.value() ?? null) : null;
  const open = useEntityCommand(entities, "open");
  const stop = useEntityCommand(entities, "stop");

  const isOpen = createMemo(() => entities().some(isCoverOpen));
  const openCount = createMemo(() => entities().filter(isCoverOpen).length);

  const fillValue = createMemo(() => displayPosition() ?? (isOpen() ? 100 : 0));

  const iconName = createMemo(() => getCoverIcon(isOpen(), primary()?.deviceClass ?? null));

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
      sliding: sliding(),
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

  const handleDirectionalCommit = (delta: number) => {
    if (Math.abs(delta) >= DIRECTIONAL_SLIDE_THRESHOLD && entityIds().length > 0) {
      fire(open.run(delta > 0));
    }
    setSlideDelta(0);
  };

  const actsInBulk = () => count() <= 1 || entities().every(coverJoinsBulk);

  // A moving cover stops; a group moves together, towards closed while any is open.
  const handleTap = () => {
    if (!actsInBulk()) {
      widget.openSheet();
      return;
    }
    if (entityIds().length === 0 || open.busy()) return;
    if (count() === 1 && movement() !== undefined && canStop()) return fire(stop.run());
    fire(open.run(!isOpen()));
  };

  const slide = () => {
    if (!actsInBulk()) return undefined;
    if (supportsPosition()) return positionCommand;
    return {
      value: slideDelta(),
      onChange: setSlideDelta,
      onCommit: handleDirectionalCommit,
      range: { min: -100, max: 100 },
      scrollWheelStep: 0,
    };
  };

  return (
    <Widget
      sheet={coverHasSlats(entities()) ? (scope) => <CoverSheet entities={scope()} /> : undefined}
      debug={{
        position: position(),
        capabilities: getCoverCapabilities(primary()),
        supportsPosition: supportsPosition(),
      }}
      tap={handleTap}
      slide={slide()}
      slideFill={false}
      tone={isOpen() ? "info" : "neutral"}
      loading={open.busy()}
    >
      <Widget.SliderFill value={fillValue()} isDragging={positionCommand.dragging()} />
      <Widget.Head icon={iconName()} eyebrow={lines().eyebrow} count={entities().length} />
      <Widget.Hero
        value={lines().hero}
        unit={typeof lines().hero === "number" ? "%" : undefined}
        art={
          <Show
            when={stillKind()}
            keyed
            fallback={<ArtStrip strip={gateStrip} end={fillValue() > 50} />}
          >
            {(kind) => <CoverArt kind={kind} still={STILLS[kind]} closed={100 - fillValue()} />}
          </Show>
        }
      />
      <Show when={actsInBulk()}>
        <Widget.Controls>
          <CoverControls
            sideways={sideways()}
            canOpen={canOpen()}
            canStop={canStop()}
            canClose={canClose()}
            allOpen={allOpen()}
            allClosed={allClosed()}
            open={open}
            stop={stop}
          />
        </Widget.Controls>
      </Show>
    </Widget>
  );
}

export default defineWidget({
  manifest: {
    description: "Control covers, blinds, and shutters",
    icon: "mdi:window-shutter",
    minSize: { w: 1, h: 1 },
    maxSize: { w: 8, h: 8 },
    capabilities: [{ domain: "cover", access: "control" }],
    examples: [
      {
        label: "Blind",
        size: { w: 2, h: 2 },
        config: { entityIds: ["cover.living_room_blinds"], art: "blind" },
      },
      {
        label: "Curtains closed",
        size: { w: 3, h: 2 },
        config: { entityIds: ["cover.bedroom_curtains"], art: "curtain" },
      },
      {
        label: "Shutter half open",
        size: { w: 2, h: 2 },
        config: { entityIds: ["cover.living_room_shutters"], art: "shutter" },
      },
      {
        label: "Garage door",
        size: { w: 3, h: 3 },
        config: { entityIds: ["cover.garage_door"], art: "garage" },
      },
      {
        label: "Blind open",
        size: { w: 3, h: 3 },
        config: { entityIds: ["cover.kitchen_blinds"], art: "blind" },
      },
      {
        label: "Gate open",
        size: { w: 2, h: 2 },
        config: { entityIds: ["cover.driveway_gate"], art: "gate" },
      },
      {
        label: "Blinds",
        size: { w: 3, h: 2 },
        config: {
          entityIds: ["cover.living_room_blinds", "cover.bedroom_curtains"],
          art: "blind",
        },
      },
    ],
  },
  settings,
  migrate: { 2: (config) => config, 3: dropTitle },
  component: CoverWidget,
});
