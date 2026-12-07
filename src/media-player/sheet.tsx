import {
  type EntityView,
  Icon,
  Sheet,
  Slider,
  Toggle,
  useEntityCommand,
  useTranslation,
  Widget,
} from "@glasshome/widget-sdk";
import { createEffect, createSignal, Show } from "solid-js";
import { fire } from "../common/command";
import { calculateFeatures, calculateProgress, formatDuration } from "./utils";

type Repeat = "off" | "all" | "one";
const REPEAT_NEXT: Record<string, Repeat> = { off: "all", all: "one", one: "off" };

const members = (e: EntityView) => e.members ?? [];
const sources = (e: EntityView) =>
  calculateFeatures(e).supportsSource ? [...(e.options.source ?? [])] : [];
const soundModes = (e: EntityView) =>
  calculateFeatures(e).supportsSoundMode ? [...(e.options.soundMode ?? [])] : [];
const duration = (e: EntityView) => e.media?.duration ?? 0;
const seekable = (e: EntityView) => calculateFeatures(e).supportsSeek && duration(e) > 0;

const asOptions = (items: readonly string[]) => items.map((value) => ({ value, label: value }));

export const mediaHasExtras = (e: EntityView) => {
  const f = calculateFeatures(e);
  return (
    members(e).length > 1 ||
    sources(e).length > 0 ||
    soundModes(e).length > 0 ||
    seekable(e) ||
    f.supportsShuffle ||
    f.supportsRepeat
  );
};

/** What the media tile cannot show: the speakers it plays on, its source, sound mode, the track position. */
export function MediaPlayerSheet(props: { entity: EntityView }) {
  const { t } = useTranslation();
  const player = () => props.entity;
  const seek = useEntityCommand(player, "seek");
  const shuffle = useEntityCommand(player, "shuffle");
  const repeatCommand = useEntityCommand(player, "repeat");
  const source = useEntityCommand(player, "source");
  const soundMode = useEntityCommand(player, "soundMode");
  const features = () => calculateFeatures(props.entity);
  const repeat = () => props.entity.repeat ?? "off";

  const [tick, setTick] = createSignal(0);
  createEffect(
    () => props.entity.state === "playing" && seekable(props.entity),
    (running) => {
      if (!running) return;
      const id = setInterval(() => setTick((t) => t + 1), 1000);
      return () => clearInterval(id);
    },
  );
  const [seeking, setSeeking] = createSignal<number>();
  const position = () => {
    tick();
    return seeking() ?? calculateProgress(props.entity) * duration(props.entity);
  };

  return (
    <>
      <Show when={members(props.entity).length > 1}>
        <Sheet.Section label={t("media-player.sheet.playing-on")} rows={members(props.entity)} />
      </Show>
      <Show when={seekable(props.entity)}>
        <Sheet.Section
          label={t("media-player.sheet.position", {
            position: formatDuration(position()),
            duration: formatDuration(duration(props.entity)),
          })}
        >
          <Slider
            value={[position()]}
            max={duration(props.entity)}
            onChange={(v) => setSeeking(v[0])}
            onChangeEnd={(v) => {
              setSeeking(undefined);
              if (v[0] !== undefined) fire(seek.run(v[0]));
            }}
            aria-label={t("media-player.sheet.position-label")}
          />
        </Sheet.Section>
      </Show>
      <Show when={features().supportsShuffle || features().supportsRepeat}>
        <Sheet.Section label={t("media-player.sheet.play-order")}>
          <div class="glasshome-sheet-actions">
            <Show when={features().supportsShuffle}>
              <Toggle
                variant="outline"
                pressed={props.entity.shuffle === true}
                onChange={(pressed) => fire(shuffle.run(pressed))}
              >
                <Icon icon="mdi:shuffle-variant" />
                {t("media-player.sheet.shuffle")}
              </Toggle>
            </Show>
            <Show when={features().supportsRepeat}>
              <Toggle
                variant="outline"
                pressed={repeat() !== "off"}
                onChange={() => fire(repeatCommand.run(REPEAT_NEXT[repeat()] ?? "off"))}
              >
                <Icon icon={repeat() === "one" ? "mdi:repeat-once" : "mdi:repeat"} />
                {repeat() === "one"
                  ? t("media-player.sheet.repeat-one")
                  : t("media-player.sheet.repeat")}
              </Toggle>
            </Show>
          </div>
        </Sheet.Section>
      </Show>
      <Show when={sources(props.entity).length}>
        <Sheet.Section label={t("media-player.sheet.source")}>
          <Widget.Choice
            label={t("media-player.sheet.source")}
            options={asOptions(sources(props.entity))}
            value={props.entity.source}
            onChange={(picked) => fire(source.run(picked))}
          />
        </Sheet.Section>
      </Show>
      <Show when={soundModes(props.entity).length}>
        <Sheet.Section label={t("media-player.sheet.sound")}>
          <Widget.Choice
            label={t("media-player.sheet.sound-mode")}
            options={asOptions(soundModes(props.entity))}
            value={props.entity.soundMode}
            onChange={(mode) => fire(soundMode.run(mode))}
          />
        </Sheet.Section>
      </Show>
    </>
  );
}
