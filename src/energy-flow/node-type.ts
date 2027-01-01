import type {
  BidirectionalNodeConfig,
  FlowNodeConfig,
  NodeType,
  SourceType,
  TwoWayType,
  UseType,
} from "./node-model";

// Frozen: before nodes had a type, the icon decided what each was drawn as.
const USE_ICONS: Record<string, UseType> = {
  "mdi:car-electric": "car",
  "mdi:car": "car",
  "mdi:ev-station": "car",
  "mdi:bicycle": "bike",
  "mdi:bicycle-electric": "bike",
  "mdi:heat-pump": "heat-pump",
  "mdi:heat-pump-outline": "heat-pump",
  "mdi:washing-machine": "washer",
  "mdi:water-boiler": "boiler",
  "mdi:stove": "oven",
  "mdi:toaster-oven": "oven",
  "mdi:fridge": "fridge",
  "mdi:fridge-outline": "fridge",
  "mdi:home": "home",
  "mdi:home-lightning-bolt": "home",
  "mdi:home-lightning-bolt-outline": "home",
};

const useType = (icon: string): UseType =>
  Object.hasOwn(USE_ICONS, icon) ? (USE_ICONS[icon] ?? "other") : "other";

// One without an icon already rested at night like solar.
const sourceType = (icon: string): SourceType =>
  icon === "" || /^mdi:(solar|sun)-/.test(icon) ? "solar" : "other";

function twoWayType(node: BidirectionalNodeConfig, icon: string): TwoWayType {
  if (node.priced || icon.startsWith("mdi:transmission-tower")) return "grid";
  const charged = Array.isArray(node.level) && node.level.length > 0;
  if (icon ? /^mdi:(home-)?battery/.test(icon) : charged) return "battery";
  return useType(icon) === "car" ? "car" : "other";
}

/** What a node is: its owner's choice, or for one saved before there was a choice, what it was drawn as. */
export function typeOf(node: FlowNodeConfig): NodeType {
  if (node.type) return node.type;
  const icon = typeof node.icon === "string" ? node.icon : "";
  if (node.kind === "input") return sourceType(icon);
  return node.kind === "output" ? useType(icon) : twoWayType(node, icon);
}
