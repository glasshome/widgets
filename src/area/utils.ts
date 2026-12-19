import type { AreaView, EntityView } from "@glasshome/widget-sdk";

export interface EntityGroups {
  lights: EntityView[];
  switches: EntityView[];
  covers: EntityView[];
  doors: EntityView[];
  climate: EntityView[];
  sensors: EntityView[];
  binarySensors: EntityView[];
}

export type AreaMetrics = {
  lightsOn: number;
  lightsTotal: number;
  coversOpen: number;
  coversTotal: number;
  coversShut: boolean;
  garageDoorOpen: boolean;
  doorsOpen: number;
  temperature: number | null;
  temperatureUnit: string | null;
  humidity: number | null;
  co2: number | null;
  pm25: number | null;
  hasPresence: boolean;
  hasMotion: boolean;
  alertCount: number;
};

interface CoverKind {
  /** A plural message: `{count}` picks the singular or the plural name. */
  key: string;
  open: string;
  closed: string;
}

const DOOR: CoverKind = {
  key: "kind.door",
  open: "mdi:door-open",
  closed: "mdi:door-closed",
};

// Doors move people and cars through the house, so they never share a one-tap bulk action with blinds.
const DOOR_KINDS: Record<string, CoverKind> = {
  garage: { key: "kind.garage-door", open: "mdi:garage-open", closed: "mdi:garage" },
  gate: { key: "kind.gate", open: "mdi:gate-open", closed: "mdi:gate" },
  door: DOOR,
};

// An awning or a window that is closed leaves the room's view as it was.
const SIGHT_BLOCKERS = new Set(["blind", "shade", "curtain", "shutter"]);

const BLINDS: CoverKind = {
  key: "kind.blind",
  open: "mdi:blinds-horizontal",
  closed: "mdi:blinds-horizontal-closed",
};
const COVERING_KINDS: Record<string, CoverKind> = {
  blind: BLINDS,
  shade: { key: "kind.shade", open: "mdi:roller-shade", closed: "mdi:roller-shade-closed" },
  curtain: { key: "kind.curtain", open: "mdi:curtains", closed: "mdi:curtains-closed" },
  shutter: {
    key: "kind.shutter",
    open: "mdi:window-shutter-open",
    closed: "mdi:window-shutter",
  },
  awning: { key: "kind.awning", open: "mdi:awning-outline", closed: "mdi:awning-outline" },
  window: { key: "kind.window", open: "mdi:window-open", closed: "mdi:window-closed" },
};

function isDoorCover(entity: EntityView): boolean {
  return entity.deviceClass != null && entity.deviceClass in DOOR_KINDS;
}

function sharedKind(
  entities: readonly EntityView[],
  table: Record<string, CoverKind>,
  mixed: CoverKind,
): CoverKind {
  const first = entities[0]?.deviceClass ?? "";
  const same = entities.every((e) => (e.deviceClass ?? "") === first);
  return (same ? table[first] : undefined) ?? mixed;
}

export const coverKind = (covers: readonly EntityView[]) =>
  sharedKind(covers, COVERING_KINDS, BLINDS);
export const doorKind = (doors: readonly EntityView[]) => sharedKind(doors, DOOR_KINDS, DOOR);

export const HIDEABLE_DOMAINS = [
  "light",
  "switch",
  "cover",
  "climate",
  "sensor",
  "binary_sensor",
] as const;

export interface AreaExclusions {
  domains: (typeof HIDEABLE_DOMAINS)[number][];
  lights: readonly string[];
  switches: readonly string[];
  covers: readonly string[];
  climate: readonly string[];
  sensors: readonly string[];
  binarySensors: readonly string[];
}

export const NO_EXCLUSIONS: AreaExclusions = {
  domains: [],
  lights: [],
  switches: [],
  covers: [],
  climate: [],
  sensors: [],
  binarySensors: [],
};

export function excludeEntities<E extends { id: string; kind: string }>(
  entities: E[],
  exclude: Partial<AreaExclusions> | undefined,
): E[] {
  const all = { ...NO_EXCLUSIONS, ...exclude };
  const hiddenDomains = new Set<string>(all.domains);
  const hiddenIds = new Set([
    ...all.lights,
    ...all.switches,
    ...all.covers,
    ...all.climate,
    ...all.sensors,
    ...all.binarySensors,
  ]);
  return entities.filter((e) => !hiddenDomains.has(e.kind) && !hiddenIds.has(e.id));
}

export function groupEntitiesByDomain(entities: readonly EntityView[]): EntityGroups {
  const groups: EntityGroups = {
    lights: [],
    switches: [],
    covers: [],
    doors: [],
    climate: [],
    sensors: [],
    binarySensors: [],
  };

  for (const entity of entities) {
    switch (entity.kind) {
      case "light":
        groups.lights.push(entity);
        break;
      case "switch":
        groups.switches.push(entity);
        break;
      case "cover":
        (isDoorCover(entity) ? groups.doors : groups.covers).push(entity);
        break;
      case "climate":
        groups.climate.push(entity);
        break;
      case "sensor":
        groups.sensors.push(entity);
        break;
      case "binary_sensor":
        groups.binarySensors.push(entity);
        break;
    }
  }

  return groups;
}

function readNumericState(entity: EntityView | undefined): number | null {
  if (!entity) return null;
  if (entity.state === null) return null;
  const val = Number.parseFloat(entity.state);
  return Number.isFinite(val) ? val : null;
}

function findSensorByClass(
  sensors: readonly EntityView[],
  deviceClass: string,
): EntityView | undefined {
  return sensors.find((s) => s.deviceClass === deviceClass && s.state !== null);
}

/**
 * Calculate area metrics. Uses AreaView.temperatureEntityId / humidityEntityId
 * when available (HA-configured sensors), falling back to deviceClass scan.
 */
export function calculateMetrics(groups: EntityGroups, area?: AreaView): AreaMetrics {
  const lightsOn = groups.lights.filter((e) => e.state === "on").length;
  const lightsTotal = groups.lights.length;

  const coversTotal = groups.covers.length;
  const coversOpen = groups.covers.filter((e) => e.state === "open").length;
  const blockers = groups.covers.filter(
    (e) => e.state !== null && (e.deviceClass == null || SIGHT_BLOCKERS.has(e.deviceClass)),
  );
  const coversShut = blockers.length > 0 && blockers.every((e) => e.state === "closed");
  const garageDoorOpen = groups.doors.some((e) => e.deviceClass === "garage" && e.state === "open");
  const doorsOpen = groups.doors.filter((e) => e.state !== "closed").length;

  // Prefer HA-configured area sensors, fall back to deviceClass scan
  const tempEntity = area?.temperatureEntityId
    ? groups.sensors.find((s) => s.id === area.temperatureEntityId)
    : findSensorByClass(groups.sensors, "temperature");
  const humEntity = area?.humidityEntityId
    ? groups.sensors.find((s) => s.id === area.humidityEntityId)
    : findSensorByClass(groups.sensors, "humidity");

  const temperature = readNumericState(tempEntity);
  const temperatureUnit = tempEntity?.unitOfMeasurement ?? null;
  const humidity = readNumericState(humEntity);
  const co2 = readNumericState(findSensorByClass(groups.sensors, "carbon_dioxide"));
  const pm25 = readNumericState(findSensorByClass(groups.sensors, "pm25"));

  const hasPresence = groups.binarySensors.some(
    (e) => (e.deviceClass === "presence" || e.deviceClass === "occupancy") && e.state === "on",
  );
  const hasMotion = groups.binarySensors.some(
    (e) => e.deviceClass === "motion" && e.state === "on",
  );
  const alertCount = groups.binarySensors.filter(
    (e) =>
      (e.deviceClass === "smoke" ||
        e.deviceClass === "gas" ||
        e.deviceClass === "carbon_monoxide") &&
      e.state === "on",
  ).length;

  return {
    lightsOn,
    lightsTotal,
    coversOpen,
    coversTotal,
    coversShut,
    garageDoorOpen,
    doorsOpen,
    temperature,
    temperatureUnit,
    humidity,
    co2,
    pm25,
    hasPresence,
    hasMotion,
    alertCount,
  };
}
