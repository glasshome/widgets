import {
  type EntityCommand,
  type EntityView,
  useEntityCommand,
  useTranslation,
} from "@glasshome/widget-sdk";
import { createEffect } from "solid-js";
import { fire, shownValue } from "../common/command";
import { volumeText } from "./words";

export const VOLUME_ICONS = [
  "mdi:volume-off",
  "mdi:volume-low",
  "mdi:volume-medium",
  "mdi:volume-high",
] as const;

const volumeStep = (percent: number, muted: boolean) => {
  if (muted || percent === 0) return 0;
  if (percent < 34) return 1;
  return percent < 67 ? 2 : 3;
};

/** One player's volume, as its fill, its key and its words show it; `awake` says whether a finger may set it. */
export function useVolume(entity: () => EntityView | undefined, awake: () => boolean) {
  const tools = useTranslation();
  const command = useEntityCommand(entity, "volume");
  const muted = useEntityCommand(entity, "muted");
  const shown = shownValue(command, () => entity()?.volume ?? 0);
  const percent = () => shown() ?? 0;
  const isMuted = () => muted.value() === true;
  const silent = () => isMuted() && !command.dragging();
  const text = () => volumeText(tools, percent());
  const line = () => tools.t("sub.volume", { level: text() });
  onceMoved(command, entity, () => {
    if (isMuted()) fire(muted.run(false));
  });
  return {
    slide: () => (awake() && entity()?.can.volume === true ? command : undefined),
    mutes: () => entity()?.can.muted === true && entity()?.can.volume === true,
    held: command.dragging,
    text,
    line,
    /** How loud it plays, or that nothing is heard. */
    words: () => (silent() ? tools.t("sub.muted") : line()),
    icon: () => VOLUME_ICONS[volumeStep(percent(), isMuted())],
    /** What the fill shows: a muted player fills nothing. */
    level: () => (silent() ? 0 : percent()),
    isMuted,
    toggleMute: () => fire(muted.run(!muted.value())),
  };
}

/** Runs once a level moved by hand has arrived, so an unmuted player is never heard at the old one. */
function onceMoved(
  command: EntityCommand<number>,
  entity: () => EntityView | undefined,
  run: () => void,
) {
  let before: number | undefined;
  createEffect(
    () => command.dragging() || command.busy(),
    (moves, moved) => {
      if (moves && !moved) before = entity()?.volume;
      if (moved && !moves && entity()?.volume !== before) run();
    },
  );
}
