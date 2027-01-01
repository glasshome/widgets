/**
 * The user-defined flow-node config model: hand-written mirror of the shapes
 * `config.ts` declares with `field.variants`, plus the cross-item validation.
 * Pure and SDK-free so server-side tests can import it (config.ts pulls the
 * DOM-only SDK barrel).
 */

import type { Part } from "../_energy-shared/bands";

export type SourceType = "solar" | "other";
export type TwoWayType = "battery" | "grid" | "car" | "other";
export type UseType =
  | "other"
  | "car"
  | "bike"
  | "heat-pump"
  | "washer"
  | "boiler"
  | "oven"
  | "fridge"
  | "home";
export type NodeType = SourceType | TwoWayType | UseType;

interface NodePresentation {
  label?: string;
  /** Only the look: `type` says what the node is. */
  icon?: string;
  /** Level sensor (%) shown on the node, e.g. battery/EV state of charge. */
  level: readonly string[];
}

interface InputNodeConfig extends NodePresentation {
  kind: "input";
  type?: SourceType;
  entities: readonly string[];
}

interface OutputNodeConfig extends NodePresentation {
  kind: "output";
  type?: UseType;
  entities: readonly string[];
  /** Computed as inputs minus the other outputs; at most one per list. */
  remainder: boolean;
}

export interface BidirectionalNodeConfig extends NodePresentation {
  kind: "bidirectional";
  type?: TwoWayType;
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

interface TypeFacts {
  labelKey: string;
  icon: string;
  part?: Part;
}

const TYPES: Record<Exclude<NodeType, "other">, TypeFacts> = {
  solar: { labelKey: "node.solar", icon: "mdi:solar-power-variant", part: "sun" },
  battery: { labelKey: "node.battery", icon: "mdi:battery-high", part: "cell" },
  grid: { labelKey: "node.grid", icon: "mdi:transmission-tower", part: "grid" },
  home: { labelKey: "node.home", icon: "mdi:home-lightning-bolt" },
  car: { labelKey: "node.ev", icon: "mdi:car-electric" },
  bike: { labelKey: "node.bike", icon: "mdi:bicycle-electric" },
  "heat-pump": { labelKey: "node.heat-pump", icon: "mdi:heat-pump" },
  washer: { labelKey: "node.washer", icon: "mdi:washing-machine" },
  boiler: { labelKey: "node.boiler", icon: "mdi:water-boiler" },
  oven: { labelKey: "node.oven", icon: "mdi:stove" },
  fridge: { labelKey: "node.fridge", icon: "mdi:fridge" },
};

const KINDS: Record<FlowNodeConfig["kind"], TypeFacts> = {
  input: { labelKey: "node.input", icon: "mdi:lightning-bolt" },
  output: { labelKey: "node.output", icon: "mdi:power-plug" },
  bidirectional: { labelKey: "node.bidirectional", icon: "mdi:swap-horizontal" },
};

/** What a node is called and shown as until the homeowner names it. */
export function factsOf(kind: FlowNodeConfig["kind"], type: NodeType): TypeFacts {
  return type === "other" ? KINDS[kind] : TYPES[type];
}

/** Where a node's power comes from; a use has no part. */
export function partOf(kind: FlowNodeConfig["kind"], type: NodeType): Part | "other" | undefined {
  return kind === "output" ? undefined : (factsOf(kind, type).part ?? "other");
}
