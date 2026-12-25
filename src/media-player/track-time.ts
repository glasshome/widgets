import { type EntityView, useEntityCommand, useWidget } from "@glasshome/widget-sdk";
import { createEffect, createMemo, createSignal, onCleanup } from "solid-js";
import { formatDuration, type Mark, markOf, type ReportedMark, secondsAt } from "./utils";

const TICK_MS = 1_000;
/** How long a new position stands before the player has to have said its own. */
const SEEK_WAIT_MS = 2_000;

/** Where a finger put the track. */
interface Aim extends Mark {
  held: boolean;
}

/** The track's position, second by second, and a finger's hand on it. */
export function useTrackTime(entity: () => EntityView | undefined) {
  const widget = useWidget();
  const seek = useEntityCommand(entity, "seek");
  const [aim, setAim] = createSignal<Aim>();
  const [tick, setTick] = createSignal(0);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const plays = createMemo(() => entity()?.state === "playing");
  const duration = createMemo(() => entity()?.media?.duration ?? 0);
  const timed = createMemo(() => duration() > 0 && entity()?.media?.position != null);
  const seeks = () => timed() && entity()?.can.seek === true;
  const mark = createMemo<ReportedMark>((last) => markOf(entity(), Date.now(), last));

  createEffect(
    () => plays() && timed() && widget.visible(),
    (runs) => {
      if (!runs) return;
      const next = () => setTick((n) => n + 1);
      // Back in sight, it shows the time it is now.
      next();
      const id = setInterval(next, TICK_MS);
      return () => clearInterval(id);
    },
  );

  const land = () => {
    clearTimeout(timer);
    setAim(undefined);
  };
  onCleanup(() => clearTimeout(timer));
  const report = createMemo(() => mark().report);
  createEffect(report, () => {
    if (aim()?.held === false) land();
  });

  const clamped = (seconds: number) => Math.min(Math.max(seconds, 0), duration());
  const now = () => clamped(secondsAt(aim() ?? mark(), Date.now()));
  const position = createMemo(() => {
    tick();
    return now();
  });
  const send = (seconds: number) => {
    setAim({ seconds, at: Date.now(), runs: plays(), held: false });
    clearTimeout(timer);
    timer = setTimeout(land, SEEK_WAIT_MS);
    seek.run(seconds).catch(land);
  };

  return {
    /** The player says how long the track is and where it stands. */
    timed,
    seeks,
    duration,
    position,
    /** 0 to 1 of the track. */
    progress: () => (duration() > 0 ? position() / duration() : 0),
    elapsed: () => formatDuration(position()),
    left: () => `-${formatDuration(duration() - position())}`,
    /** A finger is on the line. */
    held: () => aim()?.held === true,
    hold: (seconds: number) => {
      setAim({ seconds, at: 0, runs: false, held: true });
    },
    send,
    jump: (by: number) => send(Math.min(clamped(now() + by), Math.max(duration() - 1, 0))),
  };
}

export type TrackTime = ReturnType<typeof useTrackTime>;
