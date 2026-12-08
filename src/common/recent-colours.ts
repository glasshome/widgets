export const RECENT_MAX = 4;

const isHueSaturation = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length === 2 && value.every((n) => typeof n === "number");

export const acceptRecent = (s: unknown): [number, number][] | undefined =>
  Array.isArray(s) && s.length <= RECENT_MAX && s.every(isHueSaturation) ? s : undefined;
