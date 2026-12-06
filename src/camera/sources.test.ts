import { describe, expect, test } from "bun:test";
import { resolveSources } from "./sources";

const RING = {
  entityId: "camera.front_door",
  stream: {
    snapshot: "http://ha.local/api/camera_proxy/camera.front_door?token=SIGNED",
    mjpeg: "http://ha.local/api/camera_proxy_stream/camera.front_door?token=SIGNED",
  },
};

describe("resolveSources", () => {
  test("auto cascade is webrtc -> hls -> mjpeg -> snapshot", () => {
    expect(resolveSources(RING, "auto").map((s) => s.kind)).toEqual([
      "webrtc",
      "hls",
      "mjpeg",
      "snapshot",
    ]);
  });

  test("snapshot loads the view's snapshot URL as given", () => {
    const snap = resolveSources(RING, "snapshot")[0];
    expect(snap?.url).toBe(RING.stream.snapshot);
  });

  test("mjpeg loads the view's stream URL as given", () => {
    const mjpeg = resolveSources(RING, "mjpeg")[0];
    expect(mjpeg?.url).toBe(RING.stream.mjpeg);
  });

  test("a camera with no mjpeg stream skips to its snapshot", () => {
    const input = { entityId: "camera.cam", stream: { snapshot: "http://ha.local/snap" } };
    expect(resolveSources(input, "mjpeg").map((s) => s.kind)).toEqual(["snapshot"]);
    expect(resolveSources(input, "auto").map((s) => s.kind)).toEqual([
      "webrtc",
      "hls",
      "snapshot",
    ]);
  });

  test("webrtc and hls need only an entity id", () => {
    const list = resolveSources({ entityId: "camera.cam" }, "auto");
    expect(list.map((s) => s.kind)).toEqual(["webrtc", "hls"]);
  });

  test("a pinned engine leads and falls only to the lighter kinds below it", () => {
    const kinds = (engine: Parameters<typeof resolveSources>[1]) =>
      resolveSources(RING, engine).map((s) => s.kind);
    expect(kinds("webrtc")).toEqual(["webrtc", "hls", "mjpeg", "snapshot"]);
    expect(kinds("hls")).toEqual(["hls", "mjpeg", "snapshot"]);
    expect(kinds("mjpeg")).toEqual(["mjpeg", "snapshot"]);
    expect(kinds("snapshot")).toEqual(["snapshot"]);
  });

  test("an engine value the schema no longer has reads as auto", () => {
    const stale = "webrtc2" as Parameters<typeof resolveSources>[1];
    expect(resolveSources(RING, stale).map((s) => s.kind)).toEqual([
      "webrtc",
      "hls",
      "mjpeg",
      "snapshot",
    ]);
  });

  test("no entity id and no token yields nothing", () => {
    expect(resolveSources({ entityId: "" }, "auto")).toEqual([]);
  });
});
