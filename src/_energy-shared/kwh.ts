const JOULES = 1 / 3.6e6;
const CALORIES = 4.184 * JOULES;

/** One of each energy unit Home Assistant knows, in kWh. */
const IN_KWH: ReadonlyMap<string, number> = new Map([
  ["mWh", 1e-6],
  ["Wh", 1e-3],
  ["kWh", 1],
  ["MWh", 1e3],
  ["GWh", 1e6],
  ["TWh", 1e9],
  ["J", JOULES],
  ["kJ", 1e3 * JOULES],
  ["MJ", 1e6 * JOULES],
  ["GJ", 1e9 * JOULES],
  ["cal", CALORIES],
  ["kcal", 1e3 * CALORIES],
  ["Mcal", 1e6 * CALORIES],
  ["Gcal", 1e9 * CALORIES],
  ["thm", 1.054804e8 * JOULES],
]);

/** An amount counted in `unit`, in kWh; one with no energy unit reads as kWh. */
export const inKwh = (amount: number, unit: string | null | undefined): number =>
  amount * (IN_KWH.get(unit ?? "") ?? 1);
