import type { EntityView } from "@glasshome/widget-sdk";

/** Where a track stood, and when; while it plays it runs on from there. */
export interface Mark {
  seconds: number;
  at: number;
  runs: boolean;
}

export const secondsAt = ({ seconds, at, runs }: Mark, now: number) =>
  runs ? seconds + Math.max(0, now - at) / 1000 : seconds;

/** A mark, and the player's own words behind it. */
export interface ReportedMark extends Mark {
  report: string;
}

/** Many players pause and resume without saying where: the track then stops, and goes on, where it stood. */
export function markOf(
  player: Pick<EntityView, "state" | "media"> | undefined,
  now: number,
  last?: ReportedMark,
): ReportedMark {
  const { title, position = 0, positionAt } = player?.media ?? {};
  const runs = player?.state === "playing";
  const report = JSON.stringify([position, positionAt ?? title]);
  if (last?.report !== report)
    return { report, seconds: position, at: positionAt?.getTime() ?? now, runs };
  return last.runs === runs ? last : { report, seconds: secondsAt(last, now), at: now, runs };
}

const twoDigits = (n: number) => String(n).padStart(2, "0");

/** A track's time, with hours once it has any: 3:32, 1:44:00. */
export function formatDuration(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(whole / 3600);
  const mins = Math.floor((whole % 3600) / 60);
  const secs = twoDigits(whole % 60);
  return hours > 0 ? `${hours}:${twoDigits(mins)}:${secs}` : `${mins}:${secs}`;
}
