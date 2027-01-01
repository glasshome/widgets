import type { TranslationTools } from "@glasshome/widget-sdk";
import type { Part } from "../_energy-shared/bands";
import { cleanShare } from "../_energy-shared/clean";
import { ACTIVE_THRESHOLD, type ResolvedFlow, type ResolvedNode } from "./flow";
import type { NodeType } from "./node-model";

type Words = Pick<TranslationTools, "t">;

export interface Source {
  id: string;
  part: Part | "other";
  name: string;
  type: NodeType;
  icon: string;
  inW: number;
  outW: number;
  level?: number;
  /** It should have a reading and has none. */
  missing: boolean;
  /** Dark outside, and nothing to give until the sun is back. */
  resting?: boolean;
  on: boolean;
}

export interface Use {
  id: string;
  name: string;
  type: NodeType;
  icon: string;
  watts: number;
  level?: number;
  missing: boolean;
  on: boolean;
}

export interface HomeNow {
  sources: Source[];
  /** Devices widest first, then everything else, idle ones, silent ones. */
  uses: Use[];
  /** What the home uses; undefined while a missing reading leaves it unknown. */
  watts: number | undefined;
  /** How much of the grid's power is clean (%). */
  clean?: number;
}

export interface Share {
  from: string;
  /** "home", or the id of the source it goes into. */
  to: string;
  watts: number;
}

const sum = (values: readonly number[]) => values.reduce((all, value) => all + value, 0);
const missing = (node: ResolvedNode) => node.stale && !node.resting;

/** A shared screen never gets the sun sensor, so the home's own daylight stands in for it. */
export function sunIsDown(sunState: string | undefined, phase: string): boolean {
  if (sunState === "below_horizon") return true;
  if (sunState === "above_horizon") return false;
  return phase !== "day";
}

function sourceOf(node: ResolvedNode, part: Source["part"]): Source {
  const { id, type, icon, inW, outW, level, resting } = node;
  const gone = missing(node);
  const on = !gone && Math.max(inW, outW) > ACTIVE_THRESHOLD;
  return { id, part, name: node.label, type, icon, inW, outW, level, missing: gone, resting, on };
}

function restName(node: ResolvedNode, tools: Words): string {
  const house = !node.named || node.label === tools.t("node.home");
  return house ? tools.t("node.rest") : node.label;
}

function usesOf(outputs: readonly ResolvedNode[], sourceGone: boolean, tools: Words): Use[] {
  const devices = outputs.filter((node) => node.remainder || node.type !== "home");
  if (devices.every((node) => node.remainder)) return [];
  const rows = devices.map((node) => {
    const { id, type, icon, watts, level, remainder } = node;
    const gone = remainder ? sourceGone : missing(node);
    const name = remainder ? restName(node, tools) : node.label;
    const on = !gone && watts > ACTIVE_THRESHOLD;
    const rank = gone ? 3 : !on ? 2 : remainder ? 1 : 0;
    return { rank, use: { id, name, type, icon, watts, level, missing: gone, on } };
  });
  return rows.sort((a, b) => a.rank - b.rank || b.use.watts - a.use.watts).map((row) => row.use);
}

/** Every way in and out is read, so what stays inside is what the home uses. */
function closed(nodes: readonly ResolvedNode[]): boolean {
  const ways = nodes.filter((node) => node.part);
  return ways.some((node) => node.part === "grid") && !ways.some((n) => n.halfSeen || missing(n));
}

export function homeNow(flow: ResolvedFlow, tools: Words, fossilPct?: number): HomeNow {
  const nodes = flow.nodes.filter((node) => node.configured);
  const sources = nodes.flatMap((node) => (node.part ? [sourceOf(node, node.part)] : []));
  const outputs = nodes.filter((node) => !node.part);
  const sourceGone = sources.some((source) => source.missing);
  const sensors = outputs.filter((node) => node.type === "home" && !node.remainder);

  const metered = sensors.length > 0;
  const measured = metered ? sum(sensors.map((node) => node.watts)) : flow.hubW;
  const through = sum(sources.map((s) => s.inW)) - sum(sources.map((s) => s.outW));
  const unknown = metered ? sensors.some(missing) : sourceGone;
  const all = metered && !closed(nodes) ? measured : Math.max(measured, through);

  return {
    sources,
    uses: usesOf(outputs, sourceGone, tools),
    watts: unknown ? undefined : all,
    clean: fossilPct === undefined ? undefined : cleanShare(fossilPct),
  };
}

const PART_NAMES = {
  sun: "node.solar",
  grid: "node.grid",
  cell: "node.battery",
  other: "node.others",
} as const;
export const PARTS = ["sun", "grid", "cell", "other"] as const;

/** One source per part, in the order they are drawn. */
export function added(home: HomeNow, tools: Words): HomeNow {
  const sources = PARTS.flatMap((part): Source[] => {
    const all = home.sources.filter((source) => source.part === part);
    const [first] = all;
    if (!first || all.length === 1) return all;
    const reach = (source: Source) => Math.max(source.inW, source.outW);
    const widest = all.reduce((top, source) => (reach(source) > reach(top) ? source : top), first);
    const levels = all.flatMap((source) => source.level ?? []);
    return [
      {
        id: part,
        part,
        name: tools.t(PART_NAMES[part]),
        type: widest.type,
        icon: widest.icon,
        inW: sum(all.map((source) => source.inW)),
        outW: sum(all.map((source) => source.outW)),
        level: levels.length > 0 ? sum(levels) / levels.length : undefined,
        missing: all.some((source) => source.missing),
        resting: all.every((source) => source.resting),
        on: all.some((source) => source.on),
      },
    ];
  });
  return { ...home, sources };
}

const TAKES = { grid: 0, cell: 1, other: 2, sun: 3 };

/** Who gives how much to whom: solar sells first, then charges, then feeds the home; the rest feeds the home. */
export function shares(sources: readonly Source[]): Share[] {
  const live = sources.filter((source) => source.on);
  const wants = live
    .filter((source) => source.outW > 0)
    .sort((a, b) => TAKES[a.part] - TAKES[b.part])
    .map((source) => ({ to: source.id, watts: source.outW }));
  return live.flatMap((source): Share[] => {
    let left = source.inW;
    const out: Share[] = [];
    for (const want of source.part === "sun" ? wants : []) {
      const watts = Math.min(left, want.watts);
      if (watts <= 0) continue;
      out.push({ from: source.id, to: want.to, watts });
      left -= watts;
      want.watts -= watts;
    }
    if (left > 0) out.push({ from: source.id, to: "home", watts: left });
    return out;
  });
}

/** The part the most power comes from. */
export function lead(home: HomeNow): Source["part"] | undefined {
  const totals = PARTS.map((part) => ({
    part,
    watts: sum(home.sources.filter((s) => s.part === part && !s.missing).map((s) => s.inW)),
  }));
  const top = totals.reduce((best, total) => (total.watts > best.watts ? total : best));
  return top.watts > ACTIVE_THRESHOLD ? top.part : undefined;
}
