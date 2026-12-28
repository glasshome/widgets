import type { PictureFile } from "../_energy-shared/picture";
import type { Point } from "../common/art/polygon";

export const PYLON: PictureFile = { file: "pylon.webp", ratio: 316 / 640 };

/** Where the insulators end, top to bottom, as shares of the picture. */
export const WIRE_TIPS: { l: readonly Point[]; r: readonly Point[] } = {
  l: [
    [0.177, 0.228],
    [0.024, 0.422],
    [0.134, 0.613],
  ],
  r: [
    [0.826, 0.228],
    [0.977, 0.422],
    [0.862, 0.613],
  ],
};
