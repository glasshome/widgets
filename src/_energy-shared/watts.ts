import type { EntityView } from "@glasshome/widget-sdk";

// "MW" and "mW" collide case-insensitively, so those two stay exact-case; unknown units read as W.
function toWatts(value: number, unit: string | null | undefined): number {
  if (!unit) return value;
  if (unit === "MW") return value * 1e6;
  if (unit === "mW") return value / 1000;
  switch (unit.toLowerCase()) {
    case "kw":
      return value * 1000;
    case "mw":
      return value * 1e6;
    default:
      return value;
  }
}

/** Each sensor's power in watts by id; one with no reading has no entry. */
export function powerReadings(
  sensors: readonly Pick<EntityView, "id" | "state" | "unitOfMeasurement">[],
): Map<string, number> {
  const readings = new Map<string, number>();
  for (const sensor of sensors) {
    const value = sensor.state ? Number(sensor.state) : Number.NaN;
    if (Number.isFinite(value)) readings.set(sensor.id, toWatts(value, sensor.unitOfMeasurement));
  }
  return readings;
}
