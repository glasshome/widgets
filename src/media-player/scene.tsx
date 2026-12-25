import { Widget } from "@glasshome/widget-sdk";
import { For, Show } from "solid-js";
import { Devices } from "./device";
import type { Player } from "./player";

/** All that stands behind the words: the player on the home's own glass, and over it the cover in its own colours. */
export function Scene(props: { player: Player }) {
  const songs = () => props.player.songs;
  return (
    <Widget.Layer>
      <Volume player={props.player} />
      <div class="mp-stand" aria-hidden="true">
        <Devices player={props.player} />
      </div>
      <div
        class="mp-scene"
        data-covered={songs().picture() === undefined ? undefined : ""}
        aria-hidden="true"
      >
        <Widget.Backdrop class="mp-wash" src={songs().picture()}>
          <Show when={songs().leaving()} keyed>
            {(last) => (
              <img class="mp-last" src={last} alt="" onAnimationEnd={() => songs().settle()} />
            )}
          </Show>
        </Widget.Backdrop>
        <Covers class="mp-sharp" player={props.player} />
        <Covers class="mp-soft" player={props.player} />
        <Volume player={props.player} />
        <Loading player={props.player} />
      </div>
    </Widget.Layer>
  );
}

const Volume = (props: { player: Player }) => (
  <Show when={props.player.volume.slide()}>
    <Widget.SliderFill
      value={props.player.volume.level()}
      isDragging={props.player.volume.held()}
    />
  </Show>
);

/** The cover leaves with a skip, and the next one comes from the other side. */
function Covers(props: { class: string; player: Player }) {
  return (
    <div class={props.class}>
      <For each={props.player.songs.covers()}>
        {(cover) => (
          <Show when={cover.picture}>
            {(src) => (
              <img
                class="mp-cover"
                src={src()}
                alt=""
                decoding="sync"
                data-enter={cover.enter}
                data-out={props.player.songs.wayOut(cover)}
                onError={() => props.player.songs.fail(src())}
              />
            )}
          </Show>
        )}
      </For>
    </div>
  );
}

const Loading = (props: { player: Player }) => (
  <Show when={props.player.songs.loading()} keyed>
    {(src) => (
      <img
        hidden
        src={src}
        alt=""
        onLoad={() => props.player.songs.load(src)}
        onError={() => props.player.songs.fail(src)}
      />
    )}
  </Show>
);
