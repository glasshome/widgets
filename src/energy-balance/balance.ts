// DOM-free so it stays unit-testable; the widget resolves statistics and
// hands plain numbers in.

export interface BalanceInputs {
  producedKWh: number;
  gridImportKWh: number;
  gridExportKWh: number;
  batteryChargeKWh: number;
  batteryDischargeKWh: number;
  /** Measured home consumption; null derives it from the energy balance. */
  homeKWh: number | null;
}

/** Solar is optional: what is bought, or what the home uses, is enough to start. */
export const hasMeters = (config: {
  gridImportEnergyEntity: readonly string[];
  homeEnergyEntity: readonly string[];
}) => config.gridImportEnergyEntity.length > 0 || config.homeEnergyEntity.length > 0;

// Clamped at 0 so sensor noise never yields a negative home load.
export function deriveConsumption(i: BalanceInputs): number {
  if (i.homeKWh !== null) return Math.max(0, i.homeKWh);
  const c =
    i.producedKWh + i.gridImportKWh - i.gridExportKWh + i.batteryDischargeKWh - i.batteryChargeKWh;
  return Math.max(0, c);
}

/** Share of home consumption NOT drawn from the grid, clamped to 0..1. */
export function selfSufficiency(consumedKWh: number, gridImportKWh: number): number {
  if (consumedKWh <= 0) return 0;
  const s = (consumedKWh - gridImportKWh) / consumedKWh;
  return Math.min(1, Math.max(0, s));
}
