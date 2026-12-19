import type { Kind, StateEntity, TranslationTools } from "@glasshome/widget-sdk";
import { coverJoinsBulk } from "../common/group";

export interface EntitySnapshot {
  id: string;
  kind: string;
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
  /** What the count is, read after it: "2 on", "1 unlocked". */
  wordKey: string;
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
    wordKey: "chip.count.light",
    icon: "mdi:lightbulb-on",
    tone: "text-warning",
    labelKey: "chip.turn-off-lights",
    command: { word: "power", value: false },
  },
  lock: {
    activeState: "unlocked",
    wordKey: "chip.count.lock",
    icon: "lucide:unlock",
    tone: "text-destructive/80",
    labelKey: "chip.lock-doors",
    command: { word: "locked", value: true },
  },
  cover: {
    activeState: "open",
    wordKey: "chip.count.cover",
    icon: "mdi:window-shutter-open",
    tone: "text-primary",
    labelKey: "chip.close-covers",
    command: { word: "open", value: false },
    joinsBulk: coverJoinsBulk,
  },
  switch: {
    activeState: "on",
    wordKey: "chip.count.switch",
    icon: "mdi:power-plug",
    tone: "text-primary",
    labelKey: "chip.turn-off-switches",
    command: { word: "power", value: false },
  },
  fan: {
    activeState: "on",
    wordKey: "chip.count.fan",
    icon: "mdi:fan",
    tone: "text-primary",
    labelKey: "chip.turn-off-fans",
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
  wordKey?: string;
  ids: string[];
  command?: ChipCommand;
}

// A script reads as a scene; a button, helper button or automation has no action chip.
const PRESSABLE: ReadonlySet<string> = new Set(["scene"]);

/** One chip against the entities in scope, or null when it has nothing to say. */
type Tools = Pick<TranslationTools, "translateState" | "formatNumber">;

const NUMERIC = /^-?\d+(?:\.\d+)?$/;

function readingOf(tools: Tools, entity: EntitySnapshot): string {
  const reading: StateEntity = {
    kind: entity.kind as StateEntity["kind"],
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
      .filter((e) => e.kind === domain && e.state === spec.activeState)
      .filter((e) => spec.joinsBulk?.(e) ?? true)
      .filter((e) => only.length === 0 || only.includes(e.id))
      .map((e) => e.id);
    if (ids.length === 0) return null;
    return {
      labelKey: spec.labelKey,
      icon: spec.icon,
      tone: spec.tone,
      value: String(ids.length),
      wordKey: spec.wordKey,
      ids,
      command: spec.command,
    };
  }

  const id = "entityId" in chip ? chip.entityId[0] : undefined;
  if (!id) return null;

  if (chip.shows === "action") {
    const entity = entities.find((e) => e.id === id);
    if (!entity || !PRESSABLE.has(entity.kind)) return null;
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
