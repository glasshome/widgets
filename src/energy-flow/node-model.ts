/**
 * The user-defined flow-node config model: hand-written mirror of the shapes
 * `config.ts` declares with `field.variants`, plus the cross-item validation.
 * Pure and SDK-free so server-side tests can import it (config.ts pulls the
 * DOM-only SDK barrel).
 */

import type { Part } from "../_energy-shared/bands";

interface NodePresentation {
  label?: string;
  icon?: string;
  /** Level sensor (%) shown on the node, e.g. battery/EV state of charge. */
  level: readonly string[];
}

interface InputNodeConfig extends NodePresentation {
  kind: "input";
  entities: readonly string[];
}

interface OutputNodeConfig extends NodePresentation {
  kind: "output";
  entities: readonly string[];
  /** Computed as inputs minus the other outputs; at most one per list. */
  remainder: boolean;
}

export interface BidirectionalNodeConfig extends NodePresentation {
  kind: "bidirectional";
  /** Sensor for power flowing toward the home (import, discharge). */
  positive: readonly string[];
  /** Sensor for power flowing away from the home (export, charge). */
  negative: readonly string[];
  /** Single signed sensor carrying both directions; wins over positive/negative. */
  signed: readonly string[];
  /** The signed sensor reports positive while power flows AWAY from the home. */
  signedOutbound: boolean;
  /** The configured tariff prices this connection's import/export. */
  priced: boolean;
}

export type FlowNodeConfig = InputNodeConfig | OutputNodeConfig | BidirectionalNodeConfig;

function isInCapable(node: FlowNodeConfig): boolean {
  return node.kind === "input" || node.kind === "bidirectional";
}

function isOutCapable(node: FlowNodeConfig): boolean {
  return node.kind === "output" || node.kind === "bidirectional";
}

export type NodeIssue = "one-remainder" | "needs-output" | "remainder-needs-input";

/**
 * Cross-item rules the per-field schema cannot express: at most one remainder,
 * and a shape that can conserve (`sum(inputs) == sum(outputs)` needs both
 * sides representable). Returns issue ids; empty means valid. An
 * empty list is legal (the widget shows its unconfigured state instead).
 */
export function validateNodes(nodes: readonly FlowNodeConfig[]): NodeIssue[] {
  const issues: NodeIssue[] = [];
  const remainders = nodes.filter((n) => n.kind === "output" && n.remainder);
  if (remainders.length > 1) issues.push("one-remainder");
  if (nodes.some((n) => n.kind === "input") && !nodes.some(isOutCapable)) {
    issues.push("needs-output");
  }
  if (remainders.length > 0 && !nodes.some(isInCapable)) issues.push("remainder-needs-input");
  return issues;
}

export const ROLE_LABEL_KEYS = {
  solar: "node.solar",
  battery: "node.battery",
  grid: "node.grid",
  home: "node.home",
  ev: "node.ev",
} as const;

export type NodeRole = keyof typeof ROLE_LABEL_KEYS;

const isGrid = (node: BidirectionalNodeConfig) =>
  node.priced || /^mdi:transmission-tower/.test(node.icon ?? "");
const isBattery = (node: BidirectionalNodeConfig) =>
  node.icon ? /^mdi:(home-)?battery/.test(node.icon) : node.level.length > 0;

export function roleOf(node: FlowNodeConfig): NodeRole | undefined {
  const icon = node.icon ?? "";
  switch (node.kind) {
    case "input":
      return /^mdi:(solar|sun)-/.test(icon) ? "solar" : undefined;
    case "bidirectional":
      if (isGrid(node)) return "grid";
      return isBattery(node) ? "battery" : undefined;
    case "output":
      if (icon === "mdi:car-electric") return "ev";
      return /^mdi:home($|-lightning-bolt)/.test(icon) ? "home" : undefined;
  }
}

const ROLE_PARTS: Partial<Record<NodeRole, Part>> = { solar: "sun", grid: "grid", battery: "cell" };

/** Where a node's power comes from; a use has no part. */
export function partOf(node: FlowNodeConfig): Part | "other" | undefined {
  if (node.kind === "output") return undefined;
  const role = roleOf(node);
  return (role && ROLE_PARTS[role]) ?? "other";
}
