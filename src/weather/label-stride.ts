const EDGE_PX = 4;
const INSET = 0.04;
const SPAN = 0.92;

/** The hour axis labels hour `i` when it falls on the stride, and the last hour when it sits past half a stride. */
export function isLabelled(i: number, count: number, every: number): boolean {
  return i % every === 0 || (i === count - 1 && i % every > every / 2);
}

/** The smallest stride at which no two drawn labels touch; `widths[i]` is hour i's label, `plot` the chart's width. */
export function labelStride(widths: readonly number[], plot: number, gap: number): number {
  const count = widths.length;
  const x = (i: number) => plot * (INSET + (SPAN * i) / Math.max(1, count - 1));
  const left = (i: number) => {
    const w = widths[i] ?? 0;
    if (i === 0) return x(i) - EDGE_PX;
    return i === count - 1 ? x(i) + EDGE_PX - w : x(i) - w / 2;
  };
  for (let every = 1; every < 2 * count; every++) {
    const drawn = widths.flatMap((_, i) => (isLabelled(i, count, every) ? [i] : []));
    const clear = drawn.every((i, k) => {
      const prev = drawn[k - 1];
      return prev === undefined || left(prev) + (widths[prev] ?? 0) + gap <= left(i);
    });
    if (clear) return every;
  }
  return Math.max(1, 2 * count);
}
