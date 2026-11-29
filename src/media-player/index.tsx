import {
  buildDebugData,
  Button,
  ButtonGroup,
  defineConfig,
  defineWidget,
  field,
  getEntityAttribute,
  hassMediaUrl,
  Icon,
  type Infer,
  useEntity,
  useEntityCommand,
  useService,
  useTranslation,
  useWidgetContext,
  useWidgetDialog,
  useWidgetGestures,
  Widget,
  type WidgetDebugData,
  WidgetDialog,
  WidgetSliderFill,
} from "@glasshome/widget-sdk";
import { createMemo, onCleanup, Show } from "solid-js";
import { widgetDialogProps } from "../common";
import "./media.css";
import { MediaPlayerSheet, mediaHasExtras } from "./sheet";
import { calculateFeatures, getMediaIcon } from "./utils";
import { VinylRecord } from "./vinyl-record";
import { mediaEyebrow, volumeText } from "./words";
import en from "./locales/en.json";

const configSchema = defineConfig({
  title: field.title(),
  entityIds: field.entity("media_player"),
});
type MediaPlayerConfig = Infer<typeof configSchema>;

function MediaPlayerWidget(props: { config: MediaPlayerConfig }) {
  const ctx = useWidgetContext();
  const tools = useTranslation();
  const { t } = tools;
  const { setShowDialog, dialogProps } = useWidgetDialog();

  const entityId = () => props.config.entityIds[0] ?? "";
  const entity = useEntity(entityId);
  const { callService } = useService();

  const isPlaying = () => entity()?.state === "playing";
  const features = createMemo(() => {
    const e = entity();
    return e ? calculateFeatures(e) : undefined;
  });

  const mediaTitle = createMemo(() => {
    const e = entity();
    return e ? (getEntityAttribute<string>(e, "media_title") ?? "") : "";
  });
  const mediaArtist = createMemo(() => {
    const e = entity();
    return e ? (getEntityAttribute<string>(e, "media_artist") ?? "") : "";
  });
  const albumArt = createMemo(() => {
    const e = entity();
    if (!e) return undefined;
    return hassMediaUrl(getEntityAttribute<string>(e, "entity_picture"));
  });

  const serverVolume = createMemo(() => {
    const e = entity();
    const v = e ? getEntityAttribute<number>(e, "volume_level") : undefined;
    return v === undefined ? 0 : Math.round(v * 100);
  });
  const volume = useEntityCommand<number>({
    reported: serverVolume,
    send: (value) => {
      const id = entityId();
      return id
        ? callService(
            "media_player",
            "volume_set",
            { volume_level: value / 100 },
            { entity_id: id },
          )
        : Promise.resolve();
    },
    arrived: (reported, target) => Math.abs(reported - target) <= 1,
  });
  const uiVolume = volume.value;
  const isDragging = volume.dragging;

  const call = (service: string, data: Record<string, unknown> = {}) => {
    const id = entityId();
    if (id) void callService("media_player", service, data, { entity_id: id });
  };

  let volumeDebounce: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(volumeDebounce));
  const onVolumeSlide = (value: number) => {
    volume.hold(value);
    clearTimeout(volumeDebounce);
    volumeDebounce = setTimeout(() => void volume.run(value), 300);
  };

  const extras = createMemo(() => {
    const e = entity();
    return !!e && mediaHasExtras(e);
  });

  const gestures = useWidgetGestures(() => ({
    tap: () => call("media_play_pause"),
    slide: features()?.supportsVolume
      ? {
          value: uiVolume(),
          onChange: onVolumeSlide,
          min: 0,
          max: 100,
          orientation: "auto" as const,
          activationDelay: 0,
        }
      : undefined,
  }));
  onCleanup(gestures.dispose);

  const eyebrow = () => {
    const e = entity();
    return e ? mediaEyebrow(tools, e, mediaArtist()) : undefined;
  };

  const debugData = createMemo<WidgetDebugData | undefined>(() => {
    const e = entity();
    if (!e) return undefined;
    return buildDebugData(props.config as unknown as Record<string, unknown>, [e]);
  });

  return (
    <>
      <Widget
        gestures={gestures}
        variant="classic-glass"
        emptyState={
          !entity()
            ? {
                icon: <Icon icon="mdi:music" width={32} />,
                title: t("media-player.empty.title"),
                message: t("media-player.empty.message"),
              }
            : undefined
        }
      >
        <Show when={entity()}>
          {(e) => (
            <>
              <Widget.Content class="media-tile">
                <Show when={albumArt()}>
                  {(src) => (
                    <Widget.Backdrop>
                      <img src={src()} alt="" class="media-backdrop" />
                    </Widget.Backdrop>
                  )}
                </Show>
                <Show when={features()?.supportsVolume}>
                  <Widget.Layer>
                    <WidgetSliderFill value={uiVolume()} isDragging={isDragging()} />
                  </Widget.Layer>
                </Show>
                <Widget.Glyph icon={getMediaIcon(e().state)} />
                <Widget.Head
                  icon="mdi:music"
                  eyebrow={eyebrow()}
                  name={
                    mediaTitle() || props.config.title || e().friendlyName || t("media-player.name")
                  }
                  homeName={Boolean(mediaTitle() || props.config.title || e().friendlyName)}
                  active={isPlaying()}
                />
                <Widget.Hero
                  value=""
                  art={<VinylRecord imageUrl={albumArt()} isPlaying={isPlaying()} />}
                />
                <Widget.Controls>
                  <ButtonGroup
                    aria-label={t("media-player.controls.label")}
                    class="glasshome-widget-stepper"
                  >
                    <Show when={features()?.supportsPrevious}>
                      <Button
                        variant="outline"
                        size="icon"
                        aria-label={t("media-player.controls.previous")}
                        class="glasshome-widget-control"
                        onClick={() => call("media_previous_track")}
                      >
                        <Icon icon="mdi:skip-previous" width="1em" height="1em" />
                      </Button>
                    </Show>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={
                        isPlaying()
                          ? t("media-player.controls.pause")
                          : t("media-player.controls.play")
                      }
                      class="glasshome-widget-control"
                      onClick={() => call("media_play_pause")}
                    >
                      <Icon
                        icon={isPlaying() ? "mdi:pause" : "mdi:play"}
                        width="1em"
                        height="1em"
                      />
                    </Button>
                    <Show when={features()?.supportsNext}>
                      <Button
                        variant="outline"
                        size="icon"
                        aria-label={t("media-player.controls.next")}
                        class="glasshome-widget-control"
                        onClick={() => call("media_next_track")}
                      >
                        <Icon icon="mdi:skip-next" width="1em" height="1em" />
                      </Button>
                    </Show>
                  </ButtonGroup>
                  <Show when={features()?.supportsVolume}>
                    <span class="media-volume">
                      <Icon icon="mdi:volume-high" width="1em" height="1em" />
                      {volumeText(tools, uiVolume())}
                    </span>
                  </Show>
                </Widget.Controls>
              </Widget.Content>
            </>
          )}
        </Show>
      </Widget>
      <WidgetDialog
        {...widgetDialogProps}
        {...dialogProps}
        title={props.config.title || entity()?.friendlyName || t("media-player.name")}
        maxWidth="lg"
        configSchema={configSchema}
        config={props.config}
        onConfigSave={(config) => {
          ctx.updateConfig(config);
          setShowDialog(false);
        }}
        tile={{ icon: "mdi:music", tone: "var(--tone-accent)", backdrop: albumArt() }}
        {...(extras()
          ? {
              sheet: () => (
                <Show when={entity()}>
                  {(e) => (
                    <MediaPlayerSheet
                      entity={e()}
                      name={props.config.title || e().friendlyName || t("media-player.name")}
                    />
                  )}
                </Show>
              ),
            }
          : {})}
        debugData={debugData()}
      />
    </>
  );
}

export default defineWidget<MediaPlayerConfig>({
  messages: en,
  manifest: {
    name: "Media Player",
    description: "Media playback controls with album art and progress tracking",
    icon: "mdi:music",
    minSize: { w: 2, h: 1 },
    maxSize: { w: 8, h: 8 },
    defaultSize: { w: 3, h: 3 },
    sdkVersion: "^2.0.0",
    examples: [
      {
        label: "Playing",
        size: {
          w: 3,
          h: 3,
        },
        config: {
          entityIds: ["media_player.living_room_speaker"],
          title: "Living Room",
        },
      },
      {
        label: "Wide",
        size: {
          w: 4,
          h: 2,
        },
        config: {
          entityIds: ["media_player.living_room_speaker"],
          title: "Living Room",
        },
      },
      {
        label: "Large",
        size: {
          w: 4,
          h: 4,
        },
        config: {
          entityIds: ["media_player.living_room_speaker"],
          title: "Living Room",
        },
      },
    ],
  },
  configSchema,
  component: MediaPlayerWidget,
});
