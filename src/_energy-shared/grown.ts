/** Every number in a drawing plan, times `by`. */
export const grown = <T>(of: T, by: number): T => {
  if (typeof of === "number") return (of * by) as T;
  if (Array.isArray(of)) return of.map((value) => grown(value, by)) as T;
  if (typeof of !== "object" || of === null) return of;
  return Object.fromEntries(Object.entries(of).map(([k, value]) => [k, grown(value, by)])) as T;
};
