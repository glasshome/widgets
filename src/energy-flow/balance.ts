import type { Frame } from "./frames";

/** Clear of the edge at the least, in px. */
export const EDGE = 8;
/** Clear of the edge where there is room, as a share of the width. */
const MARGIN = 0.055;
/** A drawing without devices spreads this much further before it leaves the rest empty. */
const SPREAD = 0.4;
/** The widest the devices' words may push the drawing, as a share of the width. */
const NAMES = 0.24;
/** A number keeps this much, and a short reading under it. */
const NUMBER = { s: 42, m: 68 };
/** Measured as one length, so a reading that ticks never moves the drawing. */
const READING = /\d+(?:[.,]\d+)?(\s?)k?W/;
const CAPTION = { s: 11.5, m: 13 };

export const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

const LETTERS: [RegExp, number][] = [
  [/[iljtfrI1.,:;'’|()\s-]/, 0.32],
  [/[mwMW%]/, 0.84],
  [/[A-Z0-9ÄÖÜÉ]/, 0.64],
];

/** About how wide Geist sets a line, in shares of its size. */
const lineWidth = (line: string) =>
  Array.from(line).reduce(
    (all, letter) => all + (LETTERS.find(([of]) => of.test(letter))?.[1] ?? 0.57),
    0,
  );

/** What numbers over these captions cover. */
export const wordsWidth = (lines: readonly string[], size: "s" | "m") =>
  Math.max(
    NUMBER[size],
    ...lines.map((line) => lineWidth(line.replace(READING, "8.8$1kW")) * CAPTION[size]),
  );

/** What the words beside the pictures cover, `names` only where devices have rows. */
export interface Covered {
  sources: number;
  names?: number;
}

const marginFor = (w: number, drawing: number) =>
  Math.max(EDGE, Math.min((w - drawing) / 2, w * MARGIN));

/** The house over its devices: the sources to one edge, the house to the other. */
export function stackBalance(frame: Frame, w: number, { sources, names }: Covered): Frame {
  const span = frame.house - frame.pictures + frame.houseW / 2;
  const clear = frame.devices - frame.pictures;
  const below = names === undefined ? 0 : clear + frame.deviceWords + names;
  const margin = marginFor(w, sources + frame.words + Math.max(span, below));
  const pictures = margin + sources + frame.words;
  const house = w - margin - frame.houseW / 2;
  const under = house - frame.houseW / 2 + frame.device * 0.57;
  const last = w - margin - (names ?? 0) - frame.deviceWords;
  const devices = Math.min(under, Math.max(pictures + clear, last));
  return { ...frame, pictures, house, devices };
}

/** Sources, house and devices side by side, the house where the frame has it between the two. */
export function wideBalance(frame: Frame, w: number, { sources, names }: Covered): Frame {
  const left = sources + frame.words;
  if (names === undefined) {
    const span = frame.house - frame.pictures;
    const drawing = left + span + frame.houseW / 2;
    const more = clamp(w * (1 - 2 * MARGIN) - drawing, 0, span * SPREAD);
    const pictures = (w - drawing - more) / 2 + left;
    return { ...frame, pictures, house: pictures + span + more };
  }
  const span = frame.devices - frame.pictures;
  const right = Math.min(names, w * NAMES) + frame.deviceWords;
  const margin = marginFor(w, left + span + right);
  const pictures = margin + left;
  const devices = w - margin - right;
  const house = pictures + ((frame.house - frame.pictures) / span) * (devices - pictures);
  return { ...frame, pictures, house, devices };
}

/** The whole drawing to the middle, as far as the words keep `room`. */
export function smallBalance(frame: Frame, w: number, { sources }: Covered, room: number): Frame {
  const edge = frame.pictures - frame.words;
  const right = w - frame.house - frame.houseW / 2;
  const by = Math.max((right - (edge - sources)) / 2, Math.min(0, room - edge));
  return {
    ...frame,
    pictures: frame.pictures + by,
    devices: frame.devices + by,
    house: frame.house + by,
  };
}
