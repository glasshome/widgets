/** One colour per kind of power, the same in every energy widget, bright on dark glass and deeper on light. */
export const PART_COLOURS = {
  sun: { dark: "#ffb52e", light: "#ffb52e" },
  cell: { dark: "#3fe0a0", light: "#3fe0a0" },
  grid: { dark: "#58b0ff", light: "#58b0ff" },
  other: { dark: "#cfd6de", light: "#8f9aa6" },
  use: { dark: "#ffdc9e", light: "#f3bd6a" },
  fossil: { dark: "#b3a498", light: "#85776b" },
} as const satisfies Record<string, { dark: string; light: string }>;

/** Where a band arrives it has turned to warm white light, paler only a little on light glass. */
export const arrived = (colour: string, scheme: "dark" | "light") =>
  scheme === "dark" ? "#fff3d6" : `color-mix(in oklab, #fff 24%, ${colour})`;
