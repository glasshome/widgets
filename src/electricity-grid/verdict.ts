import { cleanShare } from "../_energy-shared/clean";

export type Band = "clean" | "mixed" | "dirty";
export type PriceState = "free" | "cheap" | "pricey" | "unknown";

export interface VerdictInputs {
  fossilPct: number | null;
  price: number | null;
  cheapBelow: number | null;
}

export interface Verdict {
  band: Band;
  cleanPct: number;
  price: PriceState;
}

const CLEAN_MIN = 60;
const MIXED_MIN = 30;

function bandOf(cleanPct: number): Band {
  if (cleanPct >= CLEAN_MIN) return "clean";
  if (cleanPct >= MIXED_MIN) return "mixed";
  return "dirty";
}

export function priceState(price: number | null, cheapBelow: number | null): PriceState {
  if (price === null || !Number.isFinite(price)) return "unknown";
  if (price <= 0) return "free";
  if (cheapBelow === null || !Number.isFinite(cheapBelow)) return "unknown";
  return price < cheapBelow ? "cheap" : "pricey";
}

/** Null while nothing says how clean the grid is. */
export function deriveVerdict(i: VerdictInputs): Verdict | null {
  if (i.fossilPct === null || !Number.isFinite(i.fossilPct)) return null;
  const cleanPct = cleanShare(i.fossilPct);
  return { band: bandOf(cleanPct), cleanPct, price: priceState(i.price, i.cheapBelow) };
}
