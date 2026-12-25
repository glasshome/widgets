import type { EntityView } from "@glasshome/widget-sdk";
import { createEffect, createMemo, createSignal, onCleanup } from "solid-js";

/** Where a skip goes. */
export type Way = "next" | "previous";
export const WAYS = ["previous", "next"] as const satisfies readonly Way[];

interface Song {
  key: string;
  title: string;
  picture?: string;
  /** How it takes the place of the song before it; none for the first. */
  enter?: Way | "fade";
}

/** What the widget shows: a song or a film, a player with nothing on, or one that is off. */
type PlayerFace = "media" | "idle" | "off";

const PLAYS = new Set<string | null>(["playing", "paused", "buffering"]);
const OFF = new Set<string | null>(["off", "standby", "unavailable", "unknown", null]);

export const faceOf = (e: EntityView | undefined): PlayerFace => {
  if (!e || OFF.has(e.state)) return "off";
  return PLAYS.has(e.state) || e.media?.title ? "media" : "idle";
};

/** How long a skipped song stays out of sight for the next one. */
const NEXT_SONG_MS = 2_500;
/** How long a song with no picture may still get one; many players send it after the title. */
const LATE_PICTURE_MS = 1_000;
const NO_SONGS: readonly Song[] = [];
/** What stands in for a song while none plays, so the last one fades from sight. */
const REST: Song = { key: "", title: "", enter: "fade" };

const same = (field: "key" | "title") => ({
  equals: (a: Song | undefined, b: Song | undefined) => a?.[field] === b?.[field],
});

/**
 * The song that plays, and the covers on show: a new one joins once its picture has loaded.
 * `untitled` names what a player keeps to itself.
 */
export function useSongs(
  entity: () => EntityView | undefined,
  untitled: (e: EntityView) => string,
) {
  const [gone, setGone] = createSignal<{ way: Way; key?: string }>();
  const [loaded, setLoaded] = createSignal<string>();
  const [broken, setBroken] = createSignal<string>();
  const [settled, setSettled] = createSignal<string>();
  const [pictureless, setPictureless] = createSignal<string>();
  let way: Way | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));

  const song = createMemo<Song | undefined>((last) => {
    const e = entity();
    if (!e || faceOf(e) !== "media") {
      // Some players rest for a moment between two songs.
      if (gone()) return last;
      return e || last ? REST : undefined;
    }
    const title = e.media?.title || e.playsFrom || untitled(e);
    const picture = e.picture === broken() ? undefined : e.picture;
    // A picture that arrives after its title is still the same song.
    const enter = last && (last.title === title ? "fade" : (way ?? "fade"));
    return { key: `${title}\n${picture ?? ""}`, title, picture, enter };
  }, same("key"));

  /** Its picture has yet to load, or to come at all; one already playing when the widget opens is there. */
  const waits = (now: Song, top: Song | undefined) => {
    if (now.picture)
      return now.enter !== undefined && now.picture !== top?.picture && now.picture !== loaded();
    const mayCome = now !== REST && top?.picture !== broken() && pictureless() !== now.key;
    return top?.picture !== undefined && mayCome;
  };
  const covers = createMemo<readonly Song[]>((last = NO_SONGS) => {
    const now = song();
    const top = last.at(-1);
    if (!now || now.key === top?.key || waits(now, top)) return last;
    return top ? [top, now] : [now];
  });
  const top = () => covers().at(-1);
  const waitsForPicture = createMemo(() => {
    const { key, picture } = song() ?? {};
    return !picture && key !== top()?.key ? key : undefined;
  });
  createEffect(waitsForPicture, (key) => {
    if (!key) return;
    const id = setTimeout(() => setPictureless(key), LATE_PICTURE_MS);
    return () => clearTimeout(id);
  });
  const away = () => (gone()?.key === top()?.key ? gone()?.way : undefined);
  const back = () => {
    clearTimeout(timer);
    way = undefined;
    setGone(undefined);
  };
  // The same song from its start again: it comes back.
  const startedAt = createMemo(() => entity()?.media?.positionAt?.getTime());
  createEffect(startedAt, () => {
    if (gone() && gone()?.key === song()?.key) back();
  });

  const words = createMemo(() => (song() === REST ? undefined : song()), same("title"));

  return {
    /** The song whose words show. */
    words,
    /** Nothing plays, unless a skipped song waits for the next. */
    face: (): PlayerFace => (words() ? "media" : faceOf(entity())),
    /** The cover on show, over the one that leaves. */
    covers: () => (settled() === top()?.key ? covers().slice(-1) : covers()),
    picture: () => top()?.picture,
    /** The picture before this one, until the change has ended. */
    leaving: () => (settled() === top()?.key ? undefined : covers().at(-2)?.picture),
    /** The way the song on show has left, while the next is awaited. */
    away,
    /** How a cover has left, if it has; one that another fades in over stays under it. */
    wayOut(cover: Song): Way | "fade" | undefined {
      const { key, enter, picture } = top() ?? {};
      if (cover.key === key) return away();
      if (enter !== "fade") return enter;
      return picture ? undefined : "fade";
    },
    /** The next picture, still loading. */
    loading: () => (song()?.picture === top()?.picture ? undefined : song()?.picture),
    load: setLoaded,
    fail: setBroken,
    settle: () => setSettled(top()?.key),
    /** The song on show leaves; `run` brings the next. */
    skip(side: Way, run: () => Promise<void>) {
      clearTimeout(timer);
      way = side;
      setGone({ way: side, key: top()?.key });
      timer = setTimeout(back, NEXT_SONG_MS);
      run().catch(back);
    },
  };
}
