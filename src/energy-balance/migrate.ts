const LIVE_POWER = new Set([
  "gridImportPowerEntity",
  "gridExportPowerEntity",
  "gridSignedPowerEntity",
  "solarPowerEntity",
  "homePowerEntity",
]);

/** The Now view is gone, and these five settings fed nothing else. */
export const dropLivePower = (config: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(config).filter(([key]) => !LIVE_POWER.has(key)));
