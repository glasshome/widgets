import type { StateEntity, TranslationTools } from "@glasshome/widget-sdk";

type Tools = Pick<TranslationTools, "translateState">;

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
  return tools.translateState(entity, { value: state });
}

export function binarySensorClass(tools: Pick<TranslationTools, "t">, deviceClass: string | null) {
  if (!deviceClass) return tools.t("name");
  if (Object.hasOwn(CLASS_KEYS, deviceClass)) return tools.t(CLASS_KEYS[deviceClass] ?? "");
  return tools.t("name");
}
