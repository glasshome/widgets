import { useTranslation } from "@glasshome/widget-sdk";
import { Show } from "solid-js";
import { Where } from "./device";
import { OrderKeys, PowerKey, SourceKeys, TransportKeys, VolumeKey } from "./keys";
import type { Player } from "./player";
import { TrackLine } from "./track-line";

/** Where it plays, the song, its line, and the keys, down one left edge. */
export function Face(props: { player: Player }) {
  const songs = () => props.player.songs;
  const face = () => songs().face();
  return (
    <div
      class="mp-body"
      data-face={face()}
      data-covered={songs().picture() === undefined ? undefined : ""}
      data-dragging={props.player.volume.held() ? "" : undefined}
      data-away={songs().away()}
    >
      <Show when={songs().words() || props.player.input()}>
        <Where player={props.player} />
      </Show>
      <Words player={props.player} />
      <Show when={face() === "media"}>
        <TrackLine time={props.player.time} />
      </Show>
      <Show when={face() === "idle"}>
        <SourceKeys player={props.player} />
      </Show>
      <div class="mp-keys">
        <Show when={face() !== "off"} fallback={<PowerKey player={props.player} main />}>
          <TransportKeys player={props.player} />
          <div class="mp-extras">
            <VolumeKey player={props.player} />
            <LastKeys player={props.player} />
          </div>
        </Show>
      </div>
    </div>
  );
}

/** A television is turned off from here; music is shuffled. */
function LastKeys(props: { player: Player }) {
  return (
    <Show
      when={props.player.powers()}
      fallback={
        <Show when={props.player.songs.face() === "media"}>
          <OrderKeys player={props.player} />
        </Show>
      }
    >
      <PowerKey player={props.player} />
    </Show>
  );
}

function Words(props: { player: Player }) {
  return (
    <div class="mp-words">
      <Show when={props.player.songs.words()} keyed fallback={<RestWords player={props.player} />}>
        {(song) => (
          <div class="mp-song" data-enter={song.enter}>
            <span class="mp-title" data-truncate="a title the player sends">
              {song.title}
            </span>
            <Show when={props.player.artist()}>
              <span class="mp-artist" data-truncate="an artist the player sends">
                {props.player.artist()}
              </span>
            </Show>
          </div>
        )}
      </Show>
      <span class="mp-percent" aria-hidden="true">
        {props.player.volume.text()}
      </span>
    </div>
  );
}

/** Nothing plays: the player by name, and how it is; or the input a television shows. */
const RestWords = (props: { player: Player }) => (
  <div class="mp-song">
    <Show when={props.player.input()} fallback={<Rest player={props.player} />}>
      {(input) => (
        <span class="mp-name mp-phrase" data-truncate="an input the player names">
          {input()}
        </span>
      )}
    </Show>
  </div>
);

/** Its name gives way before the number of those it plays with. */
function Rest(props: { player: Player }) {
  const { t } = useTranslation();
  return (
    <>
      <span class="mp-name">
        <span data-truncate="a name the home chose">{props.player.name()}</span>
        <Show when={props.player.count() > 0}>
          {" "}
          <span class="mp-more">{t("name.more", { count: props.player.count() })}</span>
        </Show>
      </span>
      <span class="mp-artist mp-phrase">{props.player.stateWord()}</span>
    </>
  );
}
