import { useTranslation, useWidget, Widget } from "@glasshome/widget-sdk";
import { For, Show } from "solid-js";
import { ART, type PlayerKind } from "./art";
import type { Player } from "./player";
import { mediaHasExtras } from "./sheet";

/** Where it plays, and what it plays from; a press opens the speakers. */
export function Where(props: { player: Player }) {
  const widget = useWidget();
  return (
    <Show
      when={mediaHasExtras(props.player.entity())}
      fallback={
        <div class="mp-where">
          <From player={props.player} />
        </div>
      }
    >
      <Widget.Action plain class="mp-where" run={() => widget.openSheet()}>
        <From player={props.player} />
      </Widget.Action>
    </Show>
  );
}

/** A long name gives way before the number of those it plays with, and before the app. */
function From(props: { player: Player }) {
  const { t } = useTranslation();
  return (
    <>
      <Devices player={props.player} />
      <span class="mp-from" style={breadth(props.player)}>
        <span data-truncate="a name the home chose">{props.player.name()}</span>
        <Show when={props.player.count() > 0}>
          {" "}
          <span class="mp-more">{t("name.more", { count: props.player.count() })}</span>
        </Show>
        <Show when={props.player.from()}>
          {" "}
          <span class="mp-app" data-truncate="an app the player names">
            {props.player.from()}
          </span>
        </Show>
      </span>
    </>
  );
}

/** How many times its height the picture is wide: the player's own share, and one step for each beside it. */
const breadth = (player: Player) => ({
  "--main": ART[player.kind()].ratio,
  "--others": player.beside().length,
});

/** The player as a cut-out, with those it plays with a step behind it. */
export function Devices(props: { player: Player }) {
  return (
    <span
      class="mp-devices"
      aria-hidden="true"
      data-on={props.player.isPlaying() || props.player.isOn() ? "" : undefined}
      style={breadth(props.player)}
    >
      <For each={props.player.beside()} keyed={false}>
        {(kind) => <Device kind={kind()} />}
      </For>
      <Device kind={props.player.kind()} />
    </span>
  );
}

function Device(props: { kind: PlayerKind }) {
  const widget = useWidget();
  return (
    <img
      class="mp-object"
      src={widget.asset(ART[props.kind].file) ?? undefined}
      alt=""
      style={{ "--ratio": ART[props.kind].ratio }}
    />
  );
}
