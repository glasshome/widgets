import type { FlowState } from "../_energy-shared/formatting";

export interface Tariff {
  currency?: string;
  rate?: number;
}

export interface EnergyCost {
  currency: string;
  /** Grid spend rate (currency/h). Positive = importing (spending), negative = exporting (earning). */
  gridPerHour: number;
  /** Value of self-consumed solar (currency/h): solar not sold to the grid, priced at the tariff. */
  solarSavingPerHour: number;
}

// Null unless the currency symbol and a positive rate are both set.
export function computeCost(state: FlowState, tariff: Tariff): EnergyCost | null {
  const currency = tariff.currency?.trim();
  const rate = tariff.rate;
  if (!currency || rate === undefined || !Number.isFinite(rate) || rate <= 0) return null;

  const solar = state.solarW ?? 0;
  const gridImport = state.gridImportW ?? 0;
  const gridExport = state.gridExportW ?? 0;

  const gridPerHour = ((gridImport - gridExport) / 1000) * rate;
  const solarSavingPerHour = (Math.max(0, solar - gridExport) / 1000) * rate;

  return { currency, gridPerHour, solarSavingPerHour };
}
