import {
  defineWidget,
  field,
  Icon,
  useEntity,
  useEntityCommand,
  useTranslation,
  Widget,
  type WidgetProps,
} from "@glasshome/widget-sdk";
import { createMemo, Show } from "solid-js";
import { fire, shownValue } from "../common/command";
import "./media.css";
import { MediaPlayerSheet, mediaHasExtras } from "./sheet";
import { calculateFeatures, getMediaIcon } from "./utils";
import { VinylRecord } from "./vinyl-record";
import { mediaEyebrow, volumeText } from "./words";
import en from "./locales/en.json";

const settings = {
  title: field.title(),
  entityIds: field.entity("media_player"),
};
function MediaPlayerWidget(props: WidgetProps<typeof settings>) {
  const tools = useTranslation();
  const { t } = tools;

  const entityId = () => props.config.entityIds[0] ?? "";
  const entity = useEntity(entityId);

  const isPlaying = () => entity()?.state === "playing";
  const features = createMemo(() => {
    const e = entity();
    return e ? calculateFeatures(e) : undefined;
  });

  const mediaTitle = createMemo(() => entity()?.media?.title ?? "");
  const mediaArtist = createMemo(() => entity()?.media?.artist ?? "");
  const albumArt = createMemo(() => entity()?.picture);

  const serverVolume = createMemo(() => entity()?.volume ?? 0);
  const volumeCommand = useEntityCommand(entity, "volume");
  const volume = shownValue(volumeCommand, serverVolume);
  const uiVolume = () => volume() ?? 0;
  const isDragging = volumeCommand.dragging;
  const playing = useEntityCommand(entity, "playing");
  const next = useEntityCommand(entity, "next");
  const previous = useEntityCommand(entity, "previous");
  const playPause = () => fire(playing.run(!playing.value()));

  const extras = createMemo(() => {
    const e = entity();
    return !!e && mediaHasExtras(e);
  });

  const eyebrow = () => {
    const e = entity();
    return e ? mediaEyebrow(tools, e, mediaArtist()) : undefined;
  };

  return (
    <Widget
      sheet={
        extras()
          ? () => <Show when={entity()}>{(e) => <MediaPlayerSheet entity={e()} />}</Show>
          : undefined
      }
      tap={playPause}
      slide={features()?.supportsVolume ? volumeCommand : undefined}
      slideFill={false}
      class="media-tile"
    >
      <Show when={entity()}>
        {(e) => (
          <>
            <Show when={albumArt()}>{(src) => <Widget.Backdrop src={src()} />}</Show>
            <Show when={features()?.supportsVolume}>
              <Widget.Layer>
                <Widget.SliderFill value={uiVolume()} isDragging={isDragging()} />
              </Widget.Layer>
            </Show>
            <Widget.Head
              glyph={getMediaIcon(e().state ?? "")}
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
              <Show when={features()?.supportsPrevious}>
                <Widget.Action
                  icon="mdi:skip-previous"
                  aria-label={t("media-player.controls.previous")}
                  run={previous}
                />
              </Show>
              <Widget.Action
                icon={isPlaying() ? "mdi:pause" : "mdi:play"}
                aria-label={
                  isPlaying() ? t("media-player.controls.pause") : t("media-player.controls.play")
                }
                active={isPlaying()}
                run={() => playing.run(!playing.value())}
              />
              <Show when={features()?.supportsNext}>
                <Widget.Action
                  icon="mdi:skip-next"
                  aria-label={t("media-player.controls.next")}
                  run={next}
                />
              </Show>
              <Show when={features()?.supportsVolume}>
                <span class={albumArt() ? "media-volume media-volume-art" : "media-volume"}>
                  <Icon icon="mdi:volume-high" width="1em" height="1em" />
                  {volumeText(tools, uiVolume())}
                </span>
              </Show>
            </Widget.Controls>
          </>
        )}
      </Show>
    </Widget>
  );
}

export default defineWidget({
  messages: en,
  manifest: {
    name: "Media Player",
    description: "Media playback controls with album art and progress tracking",
    icon: "mdi:music",
    minSize: { w: 2, h: 1 },
    maxSize: { w: 8, h: 8 },
    defaultSize: { w: 3, h: 3 },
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
  settings,
  component: MediaPlayerWidget,
});
