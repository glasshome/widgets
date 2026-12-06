import type { StateEntity, TranslationTools } from "@glasshome/widget-sdk";
import type { Kind } from "@glasshome/widget-contract";
import { coverJoinsBulk } from "../common/group";

export interface EntitySnapshot {
  id: string;
  /** Null with no reading; `offline` then says the device cannot be reached. */
  state: string | null;
  offline?: boolean;
  name?: string;
  unit?: string;
  icon?: string;
  deviceClass?: string;
}

/** What a chip's tap runs: a command word, and the value a counting chip sets. */
export type ChipCommand =
  | { word: "power" | "locked" | "open"; value: boolean }
  | { word: "press"; value?: undefined };

export interface DomainSpec {
  /** The state that is worth a chip. */
  activeState: string;
  icon: string;
  tone: string;
  labelKey: string;
  command: ChipCommand;
  /** Members that may move in this one-tap bulk action; every member when unset. */
  joinsBulk?: (entity: EntitySnapshot) => boolean;
}

/** A counting chip is named after what it counts. */
export const WATCH_DOMAIN: Record<string, Kind> = {
  lights: "light",
  locks: "lock",
  covers: "cover",
  switches: "switch",
  fans: "fan",
};

export const DOMAIN_SPECS: Record<string, DomainSpec> = {
  light: {
    activeState: "on",
    icon: "mdi:lightbulb-on",
    tone: "text-warning",
    labelKey: "header.chip.turn-off-lights",
    command: { word: "power", value: false },
  },
  lock: {
    activeState: "unlocked",
    icon: "lucide:unlock",
    tone: "text-destructive/80",
    labelKey: "header.chip.lock-doors",
    command: { word: "locked", value: true },
  },
  cover: {
    activeState: "open",
    icon: "mdi:window-shutter-open",
    tone: "text-primary",
    labelKey: "header.chip.close-covers",
    command: { word: "open", value: false },
    joinsBulk: coverJoinsBulk,
  },
  switch: {
    activeState: "on",
    icon: "mdi:power-plug",
    tone: "text-primary",
    labelKey: "header.chip.turn-off-switches",
    command: { word: "power", value: false },
  },
  fan: {
    activeState: "on",
    icon: "mdi:fan",
    tone: "text-primary",
    labelKey: "header.chip.turn-off-fans",
    command: { word: "power", value: false },
  },
};

export type ChipConfig =
  | { shows: string; only?: string[] }
  | { shows: "value"; entityId: string[] }
  | { shows: "action"; entityId: string[] };

export interface ResolvedChip {
  /** What the chip is called when it is not a catalog word: an entity's own name. */
  label?: string;
  labelKey?: string;
  icon: string;
  tone?: string;
  /** Null renders an icon-only chip. */
  value: string | null;
  ids: string[];
  command?: ChipCommand;
}

// A script reads as a scene; a button, helper button or automation has no action chip.
const PRESSABLE: ReadonlySet<string> = new Set(["scene", "script"]);

function domainOf(entityId: string): string {
  return entityId.split(".")[0] ?? "";
}

/** One chip against the entities in scope, or null when it has nothing to say. */
type Tools = Pick<TranslationTools, "translateState" | "formatNumber">;

const NUMERIC = /^-?\d+(?:\.\d+)?$/;

function readingOf(tools: Tools, entity: EntitySnapshot): string {
  const reading: StateEntity = {
    kind: domainOf(entity.id) as StateEntity["kind"],
    state: entity.state,
    reach: entity.offline ? "offline" : "online",
    deviceClass: (entity.deviceClass ?? null) as StateEntity["deviceClass"],
  };
  const shown =
    entity.state !== null && NUMERIC.test(entity.state)
      ? tools.formatNumber(Number(entity.state), { maximumFractionDigits: 10 })
      : tools.translateState(reading);
  return entity.unit ? `${shown} ${entity.unit}` : shown;
}

export function resolveChip(
  chip: ChipConfig,
  entities: EntitySnapshot[],
  tools: Tools,
): ResolvedChip | null {
  const domain = WATCH_DOMAIN[chip.shows];
  if (domain) {
    const spec = DOMAIN_SPECS[domain];
    if (!spec) return null;
    const only = "only" in chip ? (chip.only ?? []) : [];
    const ids = entities
      .filter((e) => domainOf(e.id) === domain && e.state === spec.activeState)
      .filter((e) => spec.joinsBulk?.(e) ?? true)
      .filter((e) => only.length === 0 || only.includes(e.id))
      .map((e) => e.id);
    if (ids.length === 0) return null;
    return {
      labelKey: spec.labelKey,
      icon: spec.icon,
      tone: spec.tone,
      value: String(ids.length),
      ids,
      command: spec.command,
    };
  }

  const id = "entityId" in chip ? chip.entityId[0] : undefined;
  if (!id) return null;

  if (chip.shows === "action") {
    if (!PRESSABLE.has(domainOf(id))) return null;
    const entity = entities.find((e) => e.id === id);
    return {
      label: entity?.name ?? id,
      icon: entity?.icon ?? "mdi:play",
      value: null,
      ids: [id],
      command: { word: "press" },
    };
  }

  const entity = entities.find((e) => e.id === id);
  if (!entity) return null;
  return {
    label: entity.name ?? id,
    icon: entity.icon ?? "mdi:gauge",
    value: readingOf(tools, entity),
    ids: [id],
  };
}

/** The title keeps this much, each chip needs this much. */
const TITLE_WIDTH = 240;
const CHIP_WIDTH = 84;

/** How many chips fit, dropping from the end. Width 0 means unmeasured. */
export function visibleCount(width: number, total: number): number {
  if (width === 0) return total;
  return Math.max(0, Math.min(total, Math.floor((width - TITLE_WIDTH) / CHIP_WIDTH)));
}

/** "Somewhere specific" with nowhere chosen: show nothing rather than the
 *  whole home, which is a different answer. */
export function needsArea(where: { scope: string; areaId?: string }): boolean {
  return where.scope === "area" && !where.areaId;
}
