import type { PictureFile } from "../_energy-shared/picture";
import type { NodeType } from "./node-model";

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

const DEVICES: Partial<Record<NodeType, PictureFile>> = {
  car: CAR,
  bike: BIKE,
  "heat-pump": HEAT_PUMP,
  washer: WASHER,
  boiler: BOILER,
  oven: OVEN,
  fridge: FRIDGE,
  // Only everything else is drawn as the home among the devices.
  home: PLUG,
};

/** The photo of a device; undefined when its icon is drawn. */
export const devicePicture = (type: NodeType): PictureFile | undefined => DEVICES[type];
