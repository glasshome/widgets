const SKIES: Record<string, string> = {
  sunny: "sky-clear.webp",
  "clear-night": "sky-clear.webp",
  windy: "sky-clear.webp",
  "windy-variant": "sky-clear.webp",
  partlycloudy: "sky-cumulus.webp",
};

/** The still photos for a sky, as file names: one lookup so the scene and its frosted copy never disagree. */
export function scenePhotos(condition: string, wintry: boolean, night: boolean) {
  const moonlit = night && !wintry;
  const season = wintry ? "winter" : moonlit ? "night" : "summer";
  return {
    sky: SKIES[condition] ?? "sky-overcast.webp",
    land: `land-${season}.webp`,
    near: `near-${season}.webp`,
    moonlit,
  };
}

export const isStillSky = (file: string) => file === "sky-clear.webp";
