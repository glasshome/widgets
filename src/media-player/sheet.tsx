import {
  type EntityView,
  Sheet,
  useEntityCommand,
  useTranslation,
  useWidget,
  Widget,
} from "@glasshome/widget-sdk";
import { For, Show } from "solid-js";
import { fire } from "../common/command";
import { move } from "./keys";
import { playersAround, useLink } from "./link";
import type { Player } from "./player";
import { faceOf, WAYS } from "./songs";
import { Speakers } from "./speakers";
import { formatDuration } from "./utils";

/** Under this height and width the widget has no room for its keys. */
const KEYS_MIN = { width: 260, height: 130 };

const optionsOf = (e: EntityView | undefined, word: "source" | "soundMode") =>
  e?.can[word] === true ? (e.options[word] ?? []) : [];

export const mediaHasExtras = (e: EntityView | undefined) =>
  !!e &&
  (playersAround(e).length > 1 ||
    (e.can.volume === true && faceOf(e) !== "off") ||
    optionsOf(e, "source").length > 0 ||
    optionsOf(e, "soundMode").length > 0 ||
    (e.can.seek === true && (e.media?.duration ?? 0) > 0) ||
    e.can.shuffle === true ||
    e.can.repeat === true ||
    e.can.next === true);

/** What the widget cannot show: the speakers it can play on, its source, sound mode, the track position. */
export function MediaPlayerSheet(props: { player: Player }) {
  const { t } = useTranslation();
  const widget = useWidget();
  const soundMode = useEntityCommand(() => props.player.entity(), "soundMode");
  const link = useLink(() => props.player.entity());
  const time = () => props.player.time;
  const bare = () => {
    const { width, height } = widget.size();
    return height < KEYS_MIN.height && width < KEYS_MIN.width;
  };
  return (
    <>
      <Show when={bare() && WAYS.some((way) => props.player.goes(way))}>
        <Sheet.Section>
          <For each={WAYS}>
            {(way) => (
              <Show when={props.player.goes(way)}>
                <Widget.Action icon={move(props.player, way).icon} run={() => props.player.go(way)}>
                  {t(move(props.player, way).text)}
                </Widget.Action>
              </Show>
            )}
          </For>
        </Sheet.Section>
      </Show>
      <Show when={props.player.powers()}>
        <Sheet.Section>
          <Sheet.Control command={props.player.power} label={t("controls.power")} />
        </Sheet.Section>
      </Show>
      <Show when={link.count() > 1} fallback={<Volume player={props.player} />}>
        <Speakers link={link} />
      </Show>
      <Show when={time().seeks()}>
        <Sheet.Section
          label={t("sheet.position", {
            position: time().elapsed(),
            duration: formatDuration(time().duration()),
          })}
        >
          <Sheet.Control
            label={t("sheet.position-label")}
            value={time().position()}
            range={{ min: 0, max: time().duration() }}
            onChange={time().hold}
            onCommit={time().send}
          />
        </Sheet.Section>
      </Show>
      <PlayOrder player={props.player} />
      <Pick
        section={t("sheet.source")}
        label={t("sheet.source")}
        options={optionsOf(props.player.entity(), "source")}
        value={props.player.entity()?.source}
        pick={(name) => fire(props.player.source.run(name))}
      />
      <Pick
        section={t("sheet.sound")}
        label={t("sheet.sound-mode")}
        options={optionsOf(props.player.entity(), "soundMode")}
        value={props.player.entity()?.soundMode}
        pick={(mode) => fire(soundMode.run(mode))}
      />
    </>
  );
}

/** For a player with no speakers beside it; a list of them holds its volume. */
function Volume(props: { player: Player }) {
  const { t } = useTranslation();
  return (
    <Show when={props.player.volume.slide()}>
      {(volume) => (
        <Sheet.Section label={props.player.volume.words()}>
          <Sheet.Control command={volume()} label={t("sheet.volume")} />
        </Sheet.Section>
      )}
    </Show>
  );
}

function PlayOrder(props: { player: Player }) {
  const { t } = useTranslation();
  return (
    <Show when={props.player.can("shuffle") || props.player.can("repeat")}>
      <Sheet.Section label={t("sheet.play-order")}>
        <Show when={props.player.can("shuffle")}>
          <Sheet.Control command={props.player.shuffle} label={t("sheet.shuffle")} />
        </Show>
        <Show when={props.player.can("repeat")}>
          <Sheet.Control command={props.player.repeat} label={t("sheet.repeat")} />
        </Show>
      </Sheet.Section>
    </Show>
  );
}

/** A pick-one the player offers: its sources, or how it sounds. */
function Pick(props: {
  section: string;
  label: string;
  options: readonly string[];
  value: string | undefined;
  pick: (picked: string) => void;
}) {
  return (
    <Show when={props.options.length > 0}>
      <Sheet.Section label={props.section}>
        <Widget.Choice
          label={props.label}
          options={props.options.map((value) => ({ value, label: value }))}
          value={props.value}
          onChange={props.pick}
        />
      </Sheet.Section>
    </Show>
  );
}
