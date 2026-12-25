import { Icon, useTranslation, Widget } from "@glasshome/widget-sdk";
import { For, Show } from "solid-js";
import { fire } from "../common/command";
import type { Player } from "./player";
import type { Way } from "./songs";
import { VOLUME_ICONS } from "./volume";

const SONGS = {
  previous: { icon: "mdi:skip-previous", text: "controls.previous" },
  next: { icon: "mdi:skip-next", text: "controls.next" },
} as const;
const STEPS = {
  previous: { icon: "mdi:rewind-10", text: "controls.back" },
  next: { icon: "mdi:fast-forward-30", text: "controls.forward" },
} as const;

/** What going a way does. */
export const move = (player: Player, way: Way) => (player.steps() ? STEPS : SONGS)[way];

/** The icons one key may wear, one over the other: a change fades in place, and none is waited for. */
export function Glyph(props: { of: readonly string[]; shown: string }) {
  return (
    <span class="mp-glyph" aria-hidden="true">
      <For each={props.of}>
        {(icon) => <Icon icon={icon} data-shown={icon === props.shown ? "" : undefined} />}
      </For>
    </span>
  );
}

const PLAY_GLYPHS = ["mdi:play", "mdi:pause"] as const;

/** Every key returns nothing: the song, the state or the level answers a press, so none draws a tick. */
function GoKey(props: { player: Player; way: Way }) {
  const { t } = useTranslation();
  return (
    <Show when={props.player.goes(props.way)}>
      <Widget.Action
        plain
        class="mp-key"
        icon={move(props.player, props.way).icon}
        aria-label={t(move(props.player, props.way).text)}
        run={() => props.player.go(props.way)}
      />
    </Show>
  );
}

export function TransportKeys(props: { player: Player }) {
  return (
    <>
      <GoKey player={props.player} way="previous" />
      <PlayKey player={props.player} />
      <GoKey player={props.player} way="next" />
    </>
  );
}

function PlayKey(props: { player: Player }) {
  const { t } = useTranslation();
  return (
    <Show when={props.player.can("playing")}>
      <Widget.Action
        plain
        class="mp-main"
        aria-label={t(props.player.isPlaying() ? "controls.pause" : "controls.play")}
        run={() => props.player.toggle()}
      >
        <Glyph of={PLAY_GLYPHS} shown={PLAY_GLYPHS[props.player.isPlaying() ? 1 : 0]} />
      </Widget.Action>
    </Show>
  );
}

/** The volume as a key: it wears the level, and a press mutes. */
export function VolumeKey(props: { player: Player }) {
  const { t } = useTranslation();
  return (
    <Show when={props.player.volume.mutes()}>
      <Widget.Action
        plain
        class="mp-volume"
        aria-label={t("controls.mute")}
        active={props.player.volume.isMuted()}
        run={() => props.player.volume.toggleMute()}
      >
        <Glyph of={VOLUME_ICONS} shown={props.player.volume.icon()} />
      </Widget.Action>
    </Show>
  );
}

const REPEAT_NEXT = { off: "all", all: "one", one: "off" } as const;
const REPEAT_ICONS = ["mdi:repeat", "mdi:repeat-once"] as const;

/** Shuffle and repeat, for a widget with room to spare. */
export function OrderKeys(props: { player: Player }) {
  const { t } = useTranslation();
  const repeat = () => props.player.repeat.value() ?? "off";
  return (
    <>
      <Show when={props.player.can("shuffle")}>
        <Widget.Action
          plain
          class="mp-order"
          icon="mdi:shuffle"
          aria-label={t("controls.shuffle")}
          active={props.player.shuffle.value() === true}
          run={() => fire(props.player.shuffle.run(!props.player.shuffle.value()))}
        />
      </Show>
      <Show when={props.player.can("repeat")}>
        <Widget.Action
          plain
          class="mp-order mp-repeat"
          aria-label={t("controls.repeat")}
          active={repeat() !== "off"}
          run={() => fire(props.player.repeat.run(REPEAT_NEXT[repeat()]))}
        >
          <Glyph of={REPEAT_ICONS} shown={REPEAT_ICONS[repeat() === "one" ? 1 : 0]} />
        </Widget.Action>
      </Show>
    </>
  );
}

/** The one key a player that is off has is its `main` one. */
export function PowerKey(props: { player: Player; main?: boolean }) {
  const { t } = useTranslation();
  return (
    <Show when={props.player.can("power")}>
      <Widget.Action
        plain
        class={props.main ? "mp-main" : "mp-power"}
        icon="mdi:power"
        aria-label={t("controls.power")}
        run={() => fire(props.player.power.run(!props.player.power.value()))}
      />
    </Show>
  );
}

/** What the player can switch to, as keys: with nothing on, the quickest way to start something. */
export function SourceKeys(props: { player: Player }) {
  const { t } = useTranslation();
  return (
    <Show when={props.player.sources().length > 0}>
      <div class="mp-sources" role="group" aria-label={t("controls.source")}>
        <For each={props.player.sources()}>
          {(name) => (
            <Widget.Action
              class="mp-source"
              active={name === props.player.entity()?.source}
              run={() => fire(props.player.source.run(name))}
            >
              {name}
            </Widget.Action>
          )}
        </For>
      </div>
    </Show>
  );
}
