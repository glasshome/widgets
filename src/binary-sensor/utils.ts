import type { StateEntity, TranslationTools } from "@glasshome/widget-sdk";

type Tools = Pick<TranslationTools, "t" | "translateState">;

const STATE_KEYS: Record<string, [string, string]> = {
  door: ["state.open", "state.closed"],
  window: ["state.open", "state.closed"],
  garage_door: ["state.open", "state.closed"],
  opening: ["state.open", "state.closed"],
  lock: ["state.unlocked", "state.locked"],
  motion: ["state.detected", "state.clear"],
  occupancy: ["state.occupied", "state.clear"],
  presence: ["state.home", "state.away"],
  smoke: ["state.detected", "state.clear"],
  gas: ["state.detected", "state.clear"],
  moisture: ["state.wet", "state.dry"],
  vibration: ["state.vibrating", "state.still"],
  connectivity: ["state.connected", "state.disconnected"],
  battery: ["state.low", "state.normal"],
  plug: ["state.plugged-in", "state.unplugged"],
  problem: ["state.problem", "state.ok"],
  safety: ["state.unsafe", "state.safe"],
  tamper: ["state.tampered", "state.ok"],
  sound: ["state.detected", "state.clear"],
  heat: ["state.hot", "state.normal"],
  cold: ["state.cold", "state.normal"],
  light: ["state.light", "state.dark"],
  running: ["state.running", "state.stopped"],
  update: ["state.available", "state.up-to-date"],
};

const PLAIN_KEYS: [string, string] = ["state.on", "state.off"];

const CLASS_KEYS: Record<string, string> = {
  door: "class.door",
  window: "class.window",
  garage_door: "class.garage-door",
  opening: "class.opening",
  lock: "class.lock",
  motion: "class.motion",
  occupancy: "class.occupancy",
  presence: "class.presence",
  smoke: "class.smoke",
  gas: "class.gas",
  moisture: "class.moisture",
  vibration: "class.vibration",
  connectivity: "class.connectivity",
  battery: "class.battery",
  plug: "class.plug",
  problem: "class.problem",
  safety: "class.safety",
  tamper: "class.tamper",
  sound: "class.sound",
  heat: "class.heat",
  cold: "class.cold",
  light: "class.light",
  running: "class.running",
  update: "class.update",
};

export function getBinarySensorStateText(
  tools: Tools,
  sample: StateEntity | undefined,
  deviceClass: string | null,
  isOn: boolean,
): string {
  const state = isOn ? "on" : "off";
  const entity: StateEntity = sample ?? {
    kind: "binary_sensor",
    state,
    reach: "online",
    deviceClass: deviceClass as StateEntity["deviceClass"],
  };
  const word = tools.translateState(entity, { value: state });
  if (word !== state) return word;
  const keys = Object.hasOwn(STATE_KEYS, deviceClass ?? "")
    ? STATE_KEYS[deviceClass ?? ""]
    : undefined;
  return tools.t((keys ?? PLAIN_KEYS)[isOn ? 0 : 1]);
}

export function binarySensorClass(tools: Pick<TranslationTools, "t">, deviceClass: string | null) {
  if (!deviceClass) return tools.t("name");
  if (Object.hasOwn(CLASS_KEYS, deviceClass)) return tools.t(CLASS_KEYS[deviceClass] ?? "");
  return tools.t("name");
}
