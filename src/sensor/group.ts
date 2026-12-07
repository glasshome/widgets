import type { EntityView, TranslationTools } from "@glasshome/widget-sdk";

export type SensorGroupType = "mean" | "min" | "max" | "sum" | "median";

export interface SensorGroup {
  /** The aggregate of the numeric readings, or null when none reads as a number. */
  numericValue: number | null;
  /** The state word to show when there is no number. */
  state: string;
  unit?: string;
  /** "Maximum of 3"; absent for one sensor and when no reading is a number. */
  description?: string;
}

const WORDS: Record<SensorGroupType, string> = {
  mean: "sensor.group.average",
  min: "sensor.group.minimum",
  max: "sensor.group.maximum",
  sum: "sensor.group.sum",
  median: "sensor.group.median",
};

const stateOf = (e: EntityView): string =>
  e.state ?? (e.reach === "offline" ? "unavailable" : "unknown");

function combine(values: readonly number[], type: SensorGroupType): number {
  const total = values.reduce((sum, v) => sum + v, 0);
  if (type === "min") return Math.min(...values);
  if (type === "max") return Math.max(...values);
  if (type === "sum") return total;
  if (type === "mean") return total / values.length;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const upper = sorted[mid] ?? 0;
  return sorted.length % 2 === 0 ? ((sorted[mid - 1] ?? upper) + upper) / 2 : upper;
}

/** What a sensor group reads as: one sensor as it is, several as their aggregate. */
export function sensorGroup(
  tools: Pick<TranslationTools, "t">,
  entities: readonly EntityView[],
  type: SensorGroupType,
): SensorGroup {
  const first = entities[0];
  if (!first) return { numericValue: null, state: "unknown" };
  const unit = entities.find((e) => e.unitOfMeasurement)?.unitOfMeasurement ?? undefined;
  const values = entities.flatMap((e) => {
    const n = Number.parseFloat(e.state ?? "");
    return Number.isNaN(n) ? [] : [n];
  });
  if (entities.length === 1) {
    return { numericValue: values[0] ?? null, state: stateOf(first), unit };
  }
  if (values.length === 0) {
    const gone = entities.every((e) => stateOf(e) === "unavailable");
    return { numericValue: null, state: gone ? "unavailable" : "unknown", unit };
  }
  return {
    numericValue: combine(values, type),
    state: "",
    unit,
    description: tools.t("sensor.group.of-count", {
      description: tools.t(WORDS[type]),
      count: values.length,
    }),
  };
}
