import type { PictureFile } from "../_energy-shared/picture";

export type { PictureFile };

export const HOUSE: PictureFile = { file: "house.webp", ratio: 520 / 467 };

const CAR: PictureFile = { file: "car.webp", ratio: 260 / 155 };
const BIKE: PictureFile = { file: "bike.webp", ratio: 260 / 211 };
const HEAT_PUMP: PictureFile = { file: "heat-pump.webp", ratio: 260 / 246 };
const WASHER: PictureFile = { file: "washer.webp", ratio: 252 / 320 };
const BOILER: PictureFile = { file: "boiler.webp", ratio: 136 / 320 };
const OVEN: PictureFile = { file: "oven.webp", ratio: 321 / 320 };
const FRIDGE: PictureFile = { file: "fridge.webp", ratio: 145 / 320 };
const PLUG: PictureFile = { file: "plug.webp", ratio: 260 / 157 };

const DEVICES = new Map<string, PictureFile>([
  ["mdi:car-electric", CAR],
  ["mdi:car", CAR],
  ["mdi:ev-station", CAR],
  ["mdi:bicycle", BIKE],
  ["mdi:bicycle-electric", BIKE],
  ["mdi:heat-pump", HEAT_PUMP],
  ["mdi:heat-pump-outline", HEAT_PUMP],
  ["mdi:washing-machine", WASHER],
  ["mdi:water-boiler", BOILER],
  ["mdi:stove", OVEN],
  ["mdi:toaster-oven", OVEN],
  ["mdi:fridge", FRIDGE],
  ["mdi:fridge-outline", FRIDGE],
  // Only everything else has a home's icon among the devices.
  ["mdi:home", PLUG],
  ["mdi:home-lightning-bolt", PLUG],
  ["mdi:home-lightning-bolt-outline", PLUG],
]);

/** The photo of the device the owner's icon names; undefined when there is none. */
export const devicePicture = (icon: string): PictureFile | undefined => DEVICES.get(icon);
