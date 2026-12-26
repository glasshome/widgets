import { Sheet, useEntity, useTranslation, Widget } from "@glasshome/widget-sdk";
import { flush, For, Show } from "solid-js";
import { ART } from "./art";
import { Glyph } from "./keys";
import type { Link } from "./link";
import "./sheet.css";
import { faceOf } from "./songs";
import { useVolume } from "./volume";
import { restWord } from "./words";

/** Everyone the player can play on: a chain links one or lets it go, and a drag sets its own volume. */
export function Speakers(props: { link: Link }) {
  const { t } = useTranslation();
  let list: HTMLDivElement | undefined;
  const toggle = (id: string) => {
    props.link.toggle(id);
    // The player's own key goes once it has left, so focus moves on to its row.
    if (id === props.link.own()) list?.querySelector<HTMLElement>("[role=slider]")?.focus();
  };
  // The key goes with the press, so focus moves on to the first speaker it brought.
  const showAll = () => {
    const before = props.link.shown();
    props.link.unfold();
    flush();
    const first = props.link.shown().findIndex((id) => !before.includes(id));
    list?.children[first]?.querySelector("button")?.focus();
  };
  return (
    <Sheet.Section label={t("sheet.speakers")}>
      <div
        class="mp-speakers"
        ref={(el) => {
          list = el;
        }}
      >
        <For each={props.link.shown()}>
          {(id) => <Speaker id={id} link={props.link} toggle={() => toggle(id)} />}
        </For>
        <Show when={props.link.folds()}>
          <Widget.Action run={showAll}>
            {t("sheet.show-all", { count: props.link.count() })}
          </Widget.Action>
        </Show>
      </div>
    </Sheet.Section>
  );
}

function Speaker(props: { id: string; link: Link; toggle: () => void }) {
  const tools = useTranslation();
  const entity = useEntity(() => props.id);
  const plays = () => props.link.plays(props.id);
  const volume = useVolume(entity, () => plays() && faceOf(entity()) !== "off");
  const state = () => {
    const e = entity();
    if (!e) return undefined;
    if (volume.slide()) return volume.words();
    return faceOf(e) === "media" && e.media?.title ? e.media.title : restWord(tools, e);
  };
  return (
    <Sheet.Row
      icon={entity()?.icon ?? ART.speaker.icon}
      name={entity()?.name ?? props.id}
      state={state()}
      tone="var(--tone-accent)"
      active={plays()}
      slide={volume.slide()}
      fill={volume.slide() ? volume.level() : 0}
      aside={
        <Show when={props.link.switches(props.id)}>
          <LinkKey
            name={entity()?.name ?? props.id}
            plays={plays()}
            rests={entity()?.reach === "offline"}
            toggle={() => props.toggle()}
          />
        </Show>
      }
    />
  );
}

const LINK_GLYPHS = ["lucide:unlink", "lucide:link"] as const;

function LinkKey(props: { name: string; plays: boolean; rests: boolean; toggle: () => void }) {
  const { t } = useTranslation();
  return (
    <Widget.Action
      class="mp-link"
      aria-label={t("sheet.play-on", { name: props.name })}
      active={props.plays}
      disabled={props.rests}
      run={() => props.toggle()}
    >
      <Glyph of={LINK_GLYPHS} shown={LINK_GLYPHS[props.plays ? 1 : 0]} />
    </Widget.Action>
  );
}
