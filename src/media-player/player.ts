import {
  type EntityView,
  useEntities,
  useEntity,
  useEntityCommand,
  useTranslation,
} from "@glasshome/widget-sdk";
import { createMemo } from "solid-js";
import { fire } from "../common/command";
import { besideKind, kindOf } from "./art";
import { useSongs, type Way } from "./songs";
import { useTrackTime } from "./track-time";
import { useVolume } from "./volume";
import { mediaStateWord, restWord } from "./words";

const BACK_S = 10;
const FORWARD_S = 30;
/** How many of those it plays with are drawn beside it. */
const BESIDE_MAX = 2;

/** One player's readings and commands, in the words the widget draws; `art` is the picked picture. */
export function usePlayer(entityId: () => string, art: () => string) {
  const tools = useTranslation();
  const entity = useEntity(entityId);
  const others = useEntities(() => (entity()?.members ?? []).filter((id) => id !== entityId()));
  const songs = useSongs(entity, (e) => mediaStateWord(tools, e));
  const time = useTrackTime(entity);

  const playing = useEntityCommand(entity, "playing");
  const next = useEntityCommand(entity, "next");
  const previous = useEntityCommand(entity, "previous");
  const power = useEntityCommand(entity, "power");
  const shuffle = useEntityCommand(entity, "shuffle");
  const repeat = useEntityCommand(entity, "repeat");
  const source = useEntityCommand(entity, "source");

  const can = (word: keyof EntityView["can"]) => entity()?.can[word] === true;
  const screen = createMemo(() => entity()?.deviceClass === "tv");
  const isPlaying = () => playing.value() === true;
  const isOn = () => entity()?.state === "on";
  /** Many televisions say only that they are on, and which input or app shows. */
  const input = () => (isOn() ? entity()?.playsFrom : undefined);
  /** A television is turned off from here, and so is what is on with nothing playing. */
  const powers = () => can("power") && (screen() || isOn());
  const stateWord = createMemo(() => {
    const e = entity();
    return e ? restWord(tools, e) : "";
  });
  const title = () => songs.words()?.title ?? input();
  /** What a player says of itself, unless the widget already says it. */
  const unsaid = (word: string | undefined) => (word && word !== title() ? word : undefined);
  const artist = () => unsaid(entity()?.media?.artist);
  const from = createMemo(() => {
    const e = entity();
    return e?.playsFrom === e?.name ? undefined : unsaid(e?.playsFrom);
  });

  const toggle = () => fire(playing.run(!playing.value()));
  const wake = () => fire(power.run(true));
  // Music moves from song to song; a film moves in steps, as does what has no song beside it.
  const steps = () => time.seeks() && (screen() || !(can("next") || can("previous")));
  const goes = (way: Way) => songs.face() === "media" && (steps() || can(way));
  const go = (way: Way) => {
    if (steps()) time.jump(way === "next" ? FORWARD_S : -BACK_S);
    else songs.skip(way, () => (way === "next" ? next : previous).run());
  };

  return {
    entity,
    songs,
    time,
    can,
    screen,
    artist,
    from,
    stateWord,
    name: () => entity()?.name ?? "",
    /** How many others play the same. */
    count: () => others().length,
    kind: createMemo(() => kindOf(art(), entity()?.deviceClass)),
    beside: () =>
      others()
        .slice(0, BESIDE_MAX)
        .map((other) => besideKind(art(), other.deviceClass)),
    isPlaying,
    isOn,
    powers,
    input,
    toggle,
    tap: () => {
      if (songs.face() === "off" && can("power")) return wake;
      return can("playing") ? toggle : undefined;
    },
    steps,
    goes,
    go,
    power,
    shuffle,
    repeat,
    source,
    sources: () => (can("source") ? (entity()?.options.source ?? []) : []),
    volume: useVolume(entity, () => songs.face() !== "off"),
  };
}

export type Player = ReturnType<typeof usePlayer>;
