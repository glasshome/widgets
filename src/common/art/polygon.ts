export type Point = readonly [x: number, y: number];

/** A CSS clip-path from points in percent of the box it clips. */
export const polygon = (points: readonly Point[]) =>
  // ui-text-ok: css clip-path
  `polygon(${points.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(", ")})`;
