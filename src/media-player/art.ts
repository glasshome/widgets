/** What plays, as a cut-out file of this widget; `ratio` is its width over its height. */
export const ART = {
  speaker: { file: "bookshelf.webp", ratio: 290 / 360, icon: "mdi:speaker" },
  smart: { file: "smart.webp", ratio: 255 / 360, icon: "mdi:speaker-wireless" },
  soundbar: { file: "soundbar.webp", ratio: 480 / 237, icon: "mdi:soundbar" },
  tv: { file: "tv.webp", ratio: 361 / 360, icon: "mdi:television" },
  receiver: { file: "receiver.webp", ratio: 480 / 170, icon: "mdi:audio-video" },
} as const;

export type PlayerKind = keyof typeof ART;

const BY_DEVICE_CLASS: Partial<Record<string, PlayerKind>> = { tv: "tv", receiver: "receiver" };

const isKind = (choice: string): choice is PlayerKind => Object.hasOwn(ART, choice);

/** The picked picture, or what the home says the player is. */
export const kindOf = (choice: string, deviceClass?: string | null): PlayerKind =>
  isKind(choice) ? choice : (BY_DEVICE_CLASS[deviceClass ?? ""] ?? "speaker");

/** A player it is grouped with: what the home says it is, or a speaker like the picked one. */
export const besideKind = (choice: string, deviceClass?: string | null): PlayerKind =>
  BY_DEVICE_CLASS[deviceClass ?? ""] ?? (choice === "smart" ? "smart" : "speaker");
