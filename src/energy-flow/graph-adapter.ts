import type { TranslationTools } from "@glasshome/widget-sdk";
import { type BidirectionalInput, normalizeBidirectional } from "../_energy-shared/calculations";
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
  partOf,
  ROLE_LABEL_KEYS,
  roleOf,
} from "./node-model";

export type PowerLookup = (entityId: string) => number | null;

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

function isHalfSeen(node: FlowNodeConfig): boolean {
  if (node.kind !== "bidirectional" || first(node.signed)) return false;
  return !first(node.positive) || !first(node.negative);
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
  let inW = 0;
  let measuredOutW = 0;
  let anyInCapableConfigured = false;

  for (const [index, node] of nodes.entries()) {
    const base = {
      id: `node-${index}`,
      kind: node.kind,
      role: roleOf(node),
      part: partOf(node),
      named: Boolean(node.label),
      inW: 0,
      outW: 0,
      label: node.label || tools.t(fallbackLabelKey(node)),
      icon: node.icon || FALLBACK_ICONS[node.kind],
      remainder: node.kind === "output" && node.remainder,
      priced: node.kind === "bidirectional" && node.priced,
      level: resolveLevel(node, lookup),
      halfSeen: isHalfSeen(node),
      resting: false,
    };
    if (node.kind === "input") {
      const r = resolveSum(node.entities, lookup);
      anyInCapableConfigured ||= r.configured;
      inW += r.watts;
      resolved.push({
        ...base,
        configured: r.configured,
        stale: r.stale,
        watts: r.watts,
        inW: r.watts,
        direction: r.watts > 0 ? "in" : "idle",
        resting:
          (base.part === "sun" || !node.icon) &&
          r.configured &&
          sunBelowHorizon &&
          r.watts <= ACTIVE_THRESHOLD,
      });
    } else if (node.kind === "output") {
      const r = node.remainder
        ? { watts: 0, stale: false, configured: false }
        : resolveSum(node.entities, lookup);
      if (!node.remainder) measuredOutW += r.watts;
      resolved.push({
        ...base,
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
        configured: r.configured,
        stale: r.stale,
        watts: r.inW > 0 ? r.inW : r.outW,
        inW: r.inW,
        outW: r.outW,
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

  return { nodes: resolved, hubW, flowState: toFlowState(resolved) };
}
