import { describe, expect, it } from "bun:test";
import { formatDuration, markOf, secondsAt } from "./utils";

const TEN_MINUTES = 600_000;
const said = { title: "Night Drive", position: 30, positionAt: new Date(0) };
const playing = { state: "playing", media: said } as const;
const paused = { state: "paused", media: said } as const;

describe("where a track stands", () => {
  it("runs on from the player's last word while it plays", () => {
    expect(secondsAt(markOf(playing, 5_000), 12_000)).toBe(42);
    expect(secondsAt(markOf(paused, 5_000), 12_000)).toBe(30);
  });

  it("stops and goes on where it stood when the player says nothing new", () => {
    const stopped = markOf(paused, 20_000, markOf(playing, 0));
    expect(secondsAt(stopped, TEN_MINUTES)).toBe(50);
    const resumed = markOf(playing, TEN_MINUTES, stopped);
    expect(secondsAt(resumed, TEN_MINUTES + 4_000)).toBe(54);
  });

  it("takes the player's next word over its own count", () => {
    const next = { ...said, position: 80, positionAt: new Date(60_000) };
    const mark = markOf({ state: "playing", media: next }, 61_000, markOf(playing, 0));
    expect(secondsAt(mark, 62_000)).toBe(82);
  });

  it("counts from the moment it hears a position with no time on it, song by song", () => {
    const untimed = (title: string) =>
      ({ state: "playing", media: { title, position: 0 } }) as const;
    const first = markOf(untimed("Night Drive"), 1_000);
    expect(secondsAt(markOf(untimed("Night Drive"), 9_000, first), 11_000)).toBe(10);
    expect(secondsAt(markOf(untimed("Slow Water"), 200_000, first), 203_000)).toBe(3);
  });

  it("never runs back when the home's clock is ahead", () => {
    const ahead = { ...said, positionAt: new Date(3_000) };
    expect(secondsAt(markOf({ state: "playing", media: ahead }, 0), 1_000)).toBe(30);
  });
});

describe("a track's time", () => {
  it.each([
    [0, "0:00"],
    [212.9, "3:32"],
    [6240, "1:44:00"],
    [-4, "0:00"],
  ])("%p s reads %s", (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text);
  });
});
