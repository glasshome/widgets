import type { EntityView } from "@glasshome/widget-sdk";

export interface MediaFeatures {
  supportsPlayPause: boolean;
  supportsVolume: boolean;
  supportsNext: boolean;
  supportsPrevious: boolean;
  supportsSeek: boolean;
  supportsSource: boolean;
  supportsSoundMode: boolean;
  supportsShuffle: boolean;
  supportsRepeat: boolean;
}

export function calculateFeatures(entity: EntityView): MediaFeatures {
  const can = entity.can;
  return {
    supportsPlayPause: can.playing === true,
    supportsVolume: can.volume === true,
    supportsNext: can.next === true,
    supportsPrevious: can.previous === true,
    supportsSeek: can.seek === true,
    supportsSource: can.source === true,
    supportsSoundMode: can.soundMode === true,
    supportsShuffle: can.shuffle === true,
    supportsRepeat: can.repeat === true,
  };
}

export function getMediaIcon(state: string): string {
  switch (state) {
    case "playing":
      return "mdi:play";
    case "paused":
      return "mdi:pause";
    case "buffering":
      return "mdi:loading";
    case "idle":
    case "off":
    case "standby":
      return "mdi:music-off";
    default:
      return "mdi:music";
  }
}

export function calculateProgress(entity: EntityView): number {
  const duration = entity.media?.duration;
  const position = entity.media?.position;
  const updatedAt = entity.media?.positionAt;

  if (duration == null || duration <= 0 || position == null) return 0;

  let currentPosition = position;
  if (updatedAt && entity.state === "playing") {
    const elapsed = (Date.now() - updatedAt.getTime()) / 1000;
    currentPosition = position + elapsed;
  }

  return Math.min(Math.max(currentPosition / duration, 0), 1);
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}
