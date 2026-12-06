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
} from "@glasshome/widget-sdk";
import { createMemo, onCleanup, Show } from "solid-js";
import { widgetDialogProps } from "../common";
import { fire } from "../common/command";
import doorSwing from "../common/art/assets/door-swing.strip";
import { ArtStrip } from "../common/art/strip";
import boltSlide from "./assets/bolt-slide.strip";
import gateSwing from "./assets/gate-swing.strip";
import { LockSheet } from "./sheet";
import { lockLines } from "./words";
import en from "./locales/en.json";

const OPEN_STATES = new Set(["unlocked", "open", "opening"]);

const ART = { door: doorSwing, gate: gateSwing, smart: boltSlide };

const configSchema = defineConfig({
  title: field.title(),
  entityIds: field.entities("lock"),
  art: field.choice(["door", "gate", "smart"], {
    title: "Lock picture",
    default: "door",
    labels: { door: "Front door", gate: "Garden gate", smart: "Smart lock" },
    icons: { door: "mdi:door", gate: "mdi:gate", smart: "mdi:lock-smart" },
  }),
});

type LockConfig = Infer<typeof configSchema>;

function LockWidget(props: { config: LockConfig }) {
  const ctx = useWidgetContext();
  const tools = useTranslation();
  const { t } = tools;
  const { setShowDialog, openDialog, dialogProps } = useWidgetDialog();

  const entities = useEntities(() => props.config.entityIds);

  const { emptyState, hasEntities, count } = useWidgetEntityGroup({
    entities,
    aggregationMode: () => "switch",
    emptyStateConfig: {
      icon: <Icon icon="mdi:lock" width={32} />,
      title: t("lock.empty.title"),
      message: t("lock.empty.message"),
    },
  });

  const lockedCount = createMemo(() => entities().filter((e) => e.state === "locked").length);
  const reportedLocked = createMemo(() => count() > 0 && lockedCount() === count());
  // Locking drives only the open bolts and unlocking only the locked ones: a motorised bolt re-drives and beeps.
  const lock = useEntityCommand(() => entities().filter((e) => e.state !== "locked"), "locked");
  const unlock = useEntityCommand(() => entities().filter((e) => e.state === "locked"), "locked");
  const isToggling = () => lock.busy() || unlock.busy();
  const isLocked = () => {
    if (lock.busy()) return true;
    if (unlock.busy()) return false;
    return reportedLocked();
  };

  const name = () =>
    props.config.title ||
    entities()
      .map((e) => e.friendlyName)
      .join(", ") ||
    t("lock.name");
  const art = () => (
    <ArtStrip
      strip={ART[props.config.art]}
      end={entities().some((e) => e.state !== null && OPEN_STATES.has(e.state))}
    />
  );
  const lines = createMemo(() =>
    lockLines(tools, {
      sample: entities()[0],
      isLocked: isLocked(),
      count: count(),
      lockedCount: lockedCount(),
    }),
  );

  // A group never unlocks in one tap: it locks what is open, and once all are locked the dialog unlocks one by one.
  const handleTap = () => {
    if (count() > 1 && isLocked()) {
      openDialog();
      return;
    }
    if (isToggling()) return;
    fire(isLocked() ? unlock.run(false) : lock.run(true));
  };

  const gestures = useWidgetGestures(() => ({
    tap: handleTap,
  }));
  onCleanup(gestures.dispose);

  const debugData = createMemo<WidgetDebugData | undefined>(() => {
    const ents = entities();
    if (ents.length === 0) return undefined;
    return buildDebugData(props.config as unknown as Record<string, unknown>, ents);
  });

  return (
    <>
      <Widget
        gestures={gestures}
        variant="classic-glass"
        tone={isLocked() ? "success" : "warning"}
        loading={isToggling()}
        emptyState={emptyState()}
      >
        <Show when={hasEntities()}>
          <Widget.Content>
            <Widget.Glyph icon={isLocked() ? "mdi:lock" : "mdi:lock-open"} />
            <Widget.Head
              icon={isLocked() ? "mdi:lock" : "mdi:lock-open-variant"}
              eyebrow={lines().eyebrow}
              name={name()}
              homeName={name() !== t("lock.name")}
              active={isLocked()}
              count={entities().length}
            />
            <Widget.Hero value={lines().hero} art={art()} />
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
        {...(count() > 1 ? { sheet: () => <LockSheet entities={entities()} /> } : {})}
        tile={{
          icon: isLocked() ? "mdi:lock" : "mdi:lock-open-variant",
          tone: isLocked() ? "var(--tone-success)" : "var(--tone-warning)",
        }}
        debugData={debugData()}
      />
    </>
  );
}

export default defineWidget<LockConfig>({
  messages: en,
  manifest: {
    name: "Lock",
    description: "Lock and unlock entities with security indicator",
    icon: "mdi:lock",
    minSize: { w: 1, h: 1 },
    maxSize: { w: 8, h: 8 },
    defaultSize: { w: 2, h: 2 },
    configVersion: 1,
    sdkVersion: "^2.0.0",
    examples: [
      {
        label: "Front door",
        size: { w: 2, h: 2 },
        config: { entityIds: ["lock.front_door_lock"], title: "Front Door", art: "door" },
      },
      {
        label: "Locked",
        size: { w: 1, h: 1 },
        config: { entityIds: ["lock.front_door_lock"], title: "Front Door", art: "door" },
      },
      {
        label: "Unlocked",
        size: { w: 2, h: 2 },
        config: { entityIds: ["lock.side_gate"], title: "Side Gate", art: "gate" },
      },
      {
        label: "Locks",
        size: { w: 3, h: 2 },
        config: {
          entityIds: ["lock.front_door_lock", "lock.back_door_lock"],
          title: "Locks",
          art: "smart",
        },
      },
    ],
  },
  configSchema,
  component: LockWidget,
});
