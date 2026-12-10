export type SourceKind = "webrtc" | "hls" | "mjpeg" | "snapshot";
export type StreamEngine = "auto" | SourceKind;

export interface CameraSource {
  kind: SourceKind;
  url?: string | null;
}

export interface CameraInput {
  entityId: string;
  stream?: { snapshot: string; mjpeg?: string };
}

const CASCADE: SourceKind[] = ["webrtc", "hls", "mjpeg", "snapshot"];

function build(kind: SourceKind, input: CameraInput): CameraSource | null {
  switch (kind) {
    case "webrtc":
    case "hls":
      return input.entityId ? { kind } : null;
    case "mjpeg": {
      const url = input.stream?.mjpeg;
      return url ? { kind, url } : null;
    }
    case "snapshot": {
      const url = input.stream?.snapshot;
      return url ? { kind, url } : null;
    }
  }
}

// A pinned engine is where the cascade starts; a failure falls to the lighter kinds below it, never up.
export function resolveSources(input: CameraInput, engine: StreamEngine): CameraSource[] {
  const from = Math.max(CASCADE.indexOf(engine as SourceKind), 0);
  return CASCADE.slice(from)
    .map((kind) => build(kind, input))
    .filter((s): s is CameraSource => s !== null);
}
