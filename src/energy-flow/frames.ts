/** Every length of a drawing, in px. */
export interface Frame {
  pictures: number;
  /** From a source's picture to the edge of its words. */
  words: number;
  house: number;
  houseW: number;
  devices: number;
  device: number;
  /** From a device's picture to its words. */
  deviceWords: number;
  panels: number;
  pylon: number;
  battery: number;
  other: number;
  /** How far a band runs level before it bends. */
  sunRun: number;
  run: number;
  useRun: number;
  /** How far the sun's band swings out on its way to the grid or a battery. */
  sell: number;
  charge: number;
  /** Between bands at the house. */
  gap: number;
  useGap: number;
}

export const SMALL: Frame = {
  pictures: 78,
  words: 21,
  house: 149,
  houseW: 72,
  devices: 78,
  device: 30,
  deviceWords: 21,
  panels: 33,
  pylon: 19,
  battery: 20,
  other: 24,
  sunRun: 6,
  run: 6,
  useRun: 0,
  sell: 20,
  charge: 20,
  gap: 3,
  useGap: 0,
};

export const STACK: Frame = {
  pictures: 171,
  words: 42,
  house: 317,
  houseW: 136,
  devices: 273,
  device: 42,
  deviceWords: 30,
  panels: 70,
  pylon: 40,
  battery: 42,
  other: 42,
  sunRun: 26,
  run: 12,
  useRun: 0,
  sell: 42,
  charge: 62,
  gap: 9,
  useGap: 0,
};

const WIDE_620: Frame = {
  ...STACK,
  pictures: 175,
  house: 319,
  houseW: 126,
  devices: 470,
  device: 41,
  deviceWords: 31,
  pylon: 35,
  battery: 36,
  useRun: 24,
  sell: 44,
  charge: 46,
  gap: 5,
  useGap: 2,
};
const WIDE_500: Frame = {
  ...WIDE_620,
  pictures: 152,
  words: 38,
  house: 268,
  houseW: 104,
  devices: 380,
  device: 38,
  deviceWords: 28,
  panels: 60,
  sunRun: 16,
  useRun: 12,
  sell: 34,
  charge: 40,
};
const WIDE_832: Frame = {
  ...WIDE_620,
  pictures: 198,
  words: 52,
  house: 416,
  houseW: 176,
  devices: 636,
  device: 49,
  deviceWords: 35,
  panels: 83,
  pylon: 41,
  battery: 44,
  other: 50,
  charge: 66,
  gap: 7,
};

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Straight lines between `points`, level before the first and after the last. */
export function along(at: number, points: readonly (readonly [number, number])[]): number {
  const next = points.findIndex(([x]) => x >= at);
  const [x1, y1] = points[next < 0 ? points.length - 1 : next] ?? [0, 0];
  const [x0, y0] = points[next < 0 ? points.length - 1 : Math.max(0, next - 1)] ?? [0, 0];
  return x1 === x0 ? y1 : mix(y0, y1, (at - x0) / (x1 - x0));
}

export function eachLength(
  frame: Frame,
  change: (value: number, key: keyof Frame) => number,
): Frame {
  const next = { ...frame };
  for (const key of Object.keys(frame) as (keyof Frame)[]) next[key] = change(frame[key], key);
  return next;
}

const DRAWN_THINGS: ReadonlySet<keyof Frame> = new Set([
  "words",
  "houseW",
  "device",
  "deviceWords",
  "panels",
  "pylon",
  "battery",
  "other",
]);

/** How much larger a wide drawing's pictures are where it has air above, below and between them. */
export const grownBy = (w: number, h: number) =>
  1 +
  0.22 *
    along(w, [
      [600, 0],
      [760, 1],
    ]) *
    along(h, [
      [330, 0],
      [450, 1],
    ]);

export const grown = (frame: Frame, by: number): Frame =>
  eachLength(frame, (value, key) => (DRAWN_THINGS.has(key) ? value * by : value));

/** The three drawn widths, and everything between them. */
export function wideFrame(w: number): Frame {
  const [from, to, t] =
    w < 620
      ? ([WIDE_500, WIDE_620, (w - 500) / 120] as const)
      : ([WIDE_620, WIDE_832, Math.min(1, (w - 620) / 212)] as const);
  return eachLength(from, (value, key) => mix(value, to[key], t));
}
