/** How much of the grid's power is clean, in whole percent, from its fossil share. */
export const cleanShare = (fossilPct: number): number =>
  Math.round(Math.min(100, Math.max(0, 100 - fossilPct)));
