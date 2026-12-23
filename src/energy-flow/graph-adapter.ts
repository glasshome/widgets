// Leaf imports, not the _energy-shared barrel: its JSX modules break bun's test transpile.
import type { TranslationTools } from "@glasshome/widget-sdk";
import { type BidirectionalInput, normalizeBidirectional } from "../_energy-shared/calculations";
import { energyColors } from "../_energy-shared/colors";
import { type EnergyTools, formatPower, MISSING } from "../_energy-shared/formatting";
import { energyIcons } from "../_energy-shared/icons";
import type { FlowEdge, FlowGraph, FlowNode } from "../_flow-graph/types";
import { computeCost, gridCostSub, solarSavingSub, type Tariff } from "./cost";
import {
  ACTIVE_THRESHOLD,
  type FlowDirection,
  type ResolvedFlow,
  type ResolvedNode,
  toFlowState,
} from "./flow";
import {
  type BidirectionalNodeConfig,
  type FlowNodeConfig,
  ROLE_LABEL_KEYS,
  roleOf,
} from "./node-model";

export type PowerLookup = (entityId: string) => number | null;

// Inverters report a few watts of standby draw at night, so an exact <= 0 test
// almost never fires. Treat anything at or below this as "resting".
const SLEEP_THRESHOLD_W = 20;

// One hue per ribbon: SVG gradients blend in sRGB, and two distant hues pass near gray.
function hubFade(color: string): string {
  return `color-mix(in oklch, ${color} 55%, var(--background, transparent))`;
}

const FALLBACK_LABELS: Record<FlowNodeConfig["kind"], string> = {
  input: "node.input",
  output: "node.output",
  bidirectional: "node.bidirectional",
};

function fallbackLabelKey(node: FlowNodeConfig): string {
  const role = roleOf(node);
  return role ? ROLE_LABEL_KEYS[role] : FALLBACK_LABELS[node.kind];
}

const FALLBACK_ICONS: Record<FlowNodeConfig["kind"], string> = {
  input: "mdi:lightning-bolt",
  output: "mdi:power-plug",
  bidirectional: "mdi:swap-horizontal",
};

// Per-kind palettes keep migrated configs on their old role colors.
const INPUT_COLORS = [energyColors.solar, energyColors.ev, energyColors.export, energyColors.home];
const OUTPUT_COLORS = [energyColors.home, energyColors.ev, energyColors.export, energyColors.solar];
const STORAGE_COLORS = [energyColors.battery, energyColors.grid, energyColors.export];

function cycle(palette: readonly string[], index: number): string {
  return palette[index % palette.length] ?? energyColors.home;
}

function first(ids: readonly string[]): string | undefined {
  return ids.length > 0 ? ids[0] : undefined;
}

/** Every entity ID a node list references (level sensors included). */
export function configEntityIds(nodes: readonly FlowNodeConfig[]): string[] {
  const ids: string[] = [];
  for (const node of nodes) {
    if (node.kind === "bidirectional") {
      ids.push(...node.positive, ...node.negative, ...node.signed);
    } else {
      ids.push(...node.entities);
    }
    ids.push(...node.level);
  }
  return ids.filter((id) => id.length > 0);
}

interface Resolved {
  watts: number;
  stale: boolean;
  configured: boolean;
}

// Sum several sensors into one node (e.g. multiple solar arrays/inverters).
// Any unavailable member marks the node stale; its share reads as 0.
function resolveSum(ids: readonly string[], lookup: PowerLookup): Resolved {
  if (ids.length === 0) return { watts: 0, stale: false, configured: false };
  let watts = 0;
  let stale = false;
  for (const id of ids) {
    const v = lookup(id);
    if (v === null) stale = true;
    else watts += v;
  }
  return { watts: Math.max(0, watts), stale, configured: true };
}

// Avoids re-warning on every reactive tick when both signed and dual are set.
const warnedBothModes = new Set<string>();

/**
 * Resolve a two-way node (dual sensors OR a single signed sensor).
 * Precedence is intentional: a configured signed sensor wins and the dual
 * sensors are ignored. Configuring both is a user mistake, so warn once.
 */
function resolveBidirectional(
  node: BidirectionalNodeConfig,
  lookup: PowerLookup,
): { inW: number; outW: number; stale: boolean; configured: boolean } {
  const posId = first(node.positive);
  const negId = first(node.negative);
  const signedId = first(node.signed);
  if (signedId && (posId || negId) && !warnedBothModes.has(signedId)) {
    warnedBothModes.add(signedId);
    console.warn(
      `energy-flow: both a signed sensor (${signedId}) and directional sensors are configured for the same node; the signed sensor wins and the directional sensors are ignored.`,
    );
  }
  if (signedId) {
    const v = lookup(signedId);
    if (v === null) return { inW: 0, outW: 0, stale: true, configured: true };
    const input: BidirectionalInput = { signed: node.signedOutbound ? -v : v };
    const n = normalizeBidirectional(input);
    return { inW: n.import, outW: n.export, stale: false, configured: true };
  }
  if (posId || negId) {
    const pos = posId ? lookup(posId) : 0;
    const neg = negId ? lookup(negId) : 0;
    const stale = pos === null || neg === null;
    const input: BidirectionalInput = { importValue: pos ?? 0, exportValue: neg ?? 0 };
    const n = normalizeBidirectional(input);
    return { inW: n.import, outW: n.export, stale, configured: true };
  }
  return { inW: 0, outW: 0, stale: false, configured: false };
}

function resolveLevel(node: FlowNodeConfig, lookup: PowerLookup): number | undefined {
  const id = first(node.level);
  const v = id ? lookup(id) : null;
  return v ?? undefined;
}

/** Resolve the configured node list against live sensor readings. */
export function resolveFlow(
  nodes: readonly FlowNodeConfig[],
  lookup: PowerLookup,
  sunBelowHorizon: boolean,
  tools: Pick<TranslationTools, "t">,
): ResolvedFlow {
  const resolved: ResolvedNode[] = [];
  const counters = { input: 0, output: 0, storage: 0 };
  let inW = 0;
  let measuredOutW = 0;
  let anyInCapableConfigured = false;

  for (const [index, node] of nodes.entries()) {
    const base = {
      id: `node-${index}`,
      kind: node.kind,
      label: node.label || tools.t(fallbackLabelKey(node)),
      icon: node.icon || FALLBACK_ICONS[node.kind],
      remainder: node.kind === "output" && node.remainder,
      priced: node.kind === "bidirectional" && node.priced,
      level: resolveLevel(node, lookup),
      resting: false,
    };
    if (node.kind === "input") {
      const r = resolveSum(node.entities, lookup);
      anyInCapableConfigured ||= r.configured;
      inW += r.watts;
      resolved.push({
        ...base,
        color: cycle(INPUT_COLORS, counters.input++),
        configured: r.configured,
        stale: r.stale,
        watts: r.watts,
        direction: r.watts > 0 ? "in" : "idle",
        resting: r.configured && sunBelowHorizon && r.watts <= SLEEP_THRESHOLD_W,
      });
    } else if (node.kind === "output") {
      const r = node.remainder
        ? { watts: 0, stale: false, configured: false }
        : resolveSum(node.entities, lookup);
      if (!node.remainder) measuredOutW += r.watts;
      resolved.push({
        ...base,
        color: cycle(OUTPUT_COLORS, counters.output++),
        configured: r.configured,
        stale: r.stale,
        watts: r.watts,
        direction: r.watts > 0 ? "out" : "idle",
      });
    } else {
      const r = resolveBidirectional(node, lookup);
      anyInCapableConfigured ||= r.configured;
      inW += r.inW;
      measuredOutW += r.outW;
      const direction: FlowDirection = r.inW > 0 ? "in" : r.outW > 0 ? "out" : "idle";
      resolved.push({
        ...base,
        color: node.priced ? energyColors.grid : cycle(STORAGE_COLORS, counters.storage++),
        configured: r.configured,
        stale: r.stale,
        watts: r.inW > 0 ? r.inW : r.outW,
        direction,
      });
    }
  }

  // Second pass: the remainder output soaks up whatever the measured outputs
  // don't account for, so the graph conserves.
  const remainderW = Math.max(0, inW - measuredOutW);
  const unknown = remainderW === 0 && resolved.some((n) => n.stale && !n.resting);
  for (const node of resolved) {
    if (!node.remainder) continue;
    node.watts = remainderW;
    node.stale = unknown;
    node.direction = remainderW > 0 ? "out" : "idle";
    node.configured = anyInCapableConfigured;
  }

  const hubW = resolved.filter((n) => n.kind === "output").reduce((sum, n) => sum + n.watts, 0);

  const homeUnknown = hubW === 0 && resolved.some((n) => n.stale && !n.resting);

  return { nodes: resolved, hubW, flowState: { ...toFlowState(resolved), homeUnknown } };
}

/** Dominant supplying node's color tints the widget shell channel; falls back
 *  to the neutral home color when nothing meaningfully flows in. */
export function dominantColor(flow: ResolvedFlow): string {
  let top: ResolvedNode | undefined;
  for (const node of flow.nodes) {
    if (node.direction !== "in" || node.watts <= ACTIVE_THRESHOLD) continue;
    if (!top || node.watts > top.watts) top = node;
  }
  return top ? top.color : energyColors.home;
}

interface NodeView {
  icon: string;
  label: string;
  value: string;
  color: string;
  idle: boolean;
  /** Running cost, earning or saving, when a tariff is set and the node carries a priceable flow. */
  sub?: string;
  /** Hub renders the house glyph instead of an icon chip. */
  hub?: boolean;
}

export interface EnergyGraph {
  graph: FlowGraph;
  views: Map<string, NodeView>;
}

export function levelPercent(level: number, tools: EnergyTools): string {
  return tools.formatNumber(Math.round(level) / 100, { style: "percent" });
}

function levelSuffix(level: number | undefined, tools: EnergyTools): string {
  return level === undefined ? "" : ` · ${levelPercent(level, tools)}`;
}

const isActive = (node: ResolvedNode) => node.watts > ACTIVE_THRESHOLD && node.direction !== "idle";

// A two-way node flowing out reverses its ribbon.
const isOutbound = (node: ResolvedNode) =>
  node.kind === "bidirectional" && node.direction === "out";

function nodeValue(node: ResolvedNode, tools: EnergyTools): string {
  if (node.resting) return tools.t("node.resting");
  if (isActive(node)) return formatPower(node.watts, tools);
  return node.stale ? MISSING : tools.t("node.idle");
}

/** What the home uses now, "--" while a missing reading leaves it unknown. */
export function homePower(flow: ResolvedFlow, tools: EnergyTools): string {
  return flow.flowState.homeUnknown ? MISSING : formatPower(flow.hubW, tools);
}

// Soft at the hub end, full node color at the node end.
function nodeEdge(node: ResolvedNode, color: string): FlowEdge {
  const idle = !isActive(node);
  const spend = node.kind === "output";
  return {
    id: node.id,
    from: { node: spend ? "hub" : node.id },
    to: { node: spend ? node.id : "hub" },
    magnitude: idle ? 0 : node.watts,
    color: spend ? hubFade(color) : color,
    colorTo: spend ? color : hubFade(color),
    direction: isOutbound(node) ? "reverse" : "forward",
    idle,
  };
}

export function buildEnergyGraph(
  flow: ResolvedFlow,
  tools: EnergyTools,
  tariff?: Tariff,
): EnergyGraph {
  const graphNodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  const views = new Map<string, NodeView>();

  const cost = tariff ? computeCost(flow.flowState, tariff) : null;
  const configuredInputs = flow.nodes.filter((n) => n.kind === "input" && n.configured);
  // Savings aggregate all production, so only a single input can carry the sub-line.
  const soleInput = configuredInputs.length === 1 ? configuredInputs[0] : undefined;
  const subOf = (node: ResolvedNode) => {
    if (node.priced && isActive(node)) return gridCostSub(cost, tools);
    return node === soleInput ? solarSavingSub(cost, tools) : undefined;
  };

  for (const node of flow.nodes) {
    if (!node.configured) continue;
    // A priced node pushing outward reads visually distinct (export teal).
    const color = node.priced && isOutbound(node) ? energyColors.export : node.color;
    views.set(node.id, {
      icon: node.icon,
      label: `${node.label}${levelSuffix(node.level, tools)}`,
      value: nodeValue(node, tools),
      color,
      idle: !isActive(node),
      sub: subOf(node),
    });
    graphNodes.push({ id: node.id, kind: node.kind === "output" ? "spend" : "source" });
    edges.push(nodeEdge(node, color));
  }

  // --- Hub: the house, carrying total consumption. ---
  graphNodes.push({ id: "hub", kind: "hub" });
  views.set("hub", {
    icon: energyIcons.home,
    label: tools.t("node.home"),
    value: homePower(flow, tools),
    color: energyColors.home,
    idle: false,
    hub: true,
  });

  return { graph: { nodes: graphNodes, edges }, views };
}
