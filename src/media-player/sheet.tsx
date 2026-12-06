import {
  type EntityView,
  Icon,
  PanelEntityRow,
  PanelRows,
  PanelSection,
  Slider,
  Toggle,
  ToggleGroup,
  ToggleGroupItem,
  useEntityCommand,
  useTranslation,
} from "@glasshome/widget-sdk";
import { createEffect, createSignal, For, Show } from "solid-js";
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

/** One pick among a few; the row wraps onto more lines when it runs out of width. */
function Choices(props: {
  label: string;
  items: string[];
  value: string | undefined;
  onPick: (value: string) => void;
}) {
  return (
    <ToggleGroup
      aria-label={props.label}
      class="w-full"
      value={props.value ?? null}
      onChange={(v: string | null) => v && props.onPick(v)}
    >
      <For each={props.items}>{(c) => <ToggleGroupItem value={c}>{c}</ToggleGroupItem>}</For>
    </ToggleGroup>
  );
}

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
export function MediaPlayerSheet(props: { entity: EntityView; name: string }) {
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
        <PanelSection label={t("media-player.sheet.playing-on")}>
          <PanelRows>
            <For each={members(props.entity)}>
              {(id) => <PanelEntityRow entityId={id} within={props.name} />}
            </For>
          </PanelRows>
        </PanelSection>
      </Show>
      <Show when={seekable(props.entity)}>
        <PanelSection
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
        </PanelSection>
      </Show>
      <Show when={features().supportsShuffle || features().supportsRepeat}>
        <PanelSection label={t("media-player.sheet.play-order")}>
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
        </PanelSection>
      </Show>
      <Show when={sources(props.entity).length}>
        <PanelSection label={t("media-player.sheet.source")}>
          <Choices
            label={t("media-player.sheet.source")}
            items={sources(props.entity)}
            value={props.entity.source}
            onPick={(picked) => fire(source.run(picked))}
          />
        </PanelSection>
      </Show>
      <Show when={soundModes(props.entity).length}>
        <PanelSection label={t("media-player.sheet.sound")}>
          <Choices
            label={t("media-player.sheet.sound-mode")}
            items={soundModes(props.entity)}
            value={props.entity.soundMode}
            onPick={(mode) => fire(soundMode.run(mode))}
          />
        </PanelSection>
      </Show>
    </>
  );
}
