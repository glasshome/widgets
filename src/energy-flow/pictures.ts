import type { PictureFile } from "../_energy-shared/pylon";

export type { PictureFile };

export const HOUSE: PictureFile = { file: "house.webp", ratio: 520 / 467 };

const CAR: PictureFile = { file: "car.webp", ratio: 260 / 156 };
const BIKE: PictureFile = { file: "bike.webp", ratio: 260 / 161 };
const HEAT_PUMP: PictureFile = { file: "climate-heatpump.webp", ratio: 359 / 360 };
const WASHER: PictureFile = { file: "washer.webp", ratio: 272 / 320 };
const BOILER: PictureFile = { file: "boiler.webp", ratio: 137 / 320 };
const OVEN: PictureFile = { file: "oven.webp", ratio: 358 / 320 };
const FRIDGE: PictureFile = { file: "fridge.webp", ratio: 132 / 320 };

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
]);

/** The photo of the device the owner's icon names; undefined when there is none. */
export const devicePicture = (icon: string): PictureFile | undefined => DEVICES.get(icon);
