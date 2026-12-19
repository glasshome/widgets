import {
  defineWidget,
  field,
  useEntity,
  useWidget,
  Widget,
  type WidgetProps,
} from "@glasshome/widget-sdk";
import { createMemo, createSignal, onCleanup, onSettled } from "solid-js";
import { CameraView } from "./camera-view";
import { createCameraPlayer } from "./create-player";
import { type CameraFacts, CameraLiveView } from "./live-view";
import { resolveSources, type StreamEngine } from "./sources";
import { dropTitle } from "../common/drop-title";

const settings = {
  entityIds: field.entity("camera"),
  streamEngine: field.choice(["auto", "webrtc", "hls", "mjpeg", "snapshot"], {
    title: "Video",
    description: "Best available picks the quickest kind the camera offers.",
    labels: {
      auto: "Best available",
      webrtc: "WebRTC",
      hls: "HLS",
      mjpeg: "MJPEG",
      snapshot: "Still pictures",
    },
    default: "auto",
    advanced: true,
  }),
  refreshInterval: field.number({
    title: "New still picture every (seconds)",
    default: 10,
    advanced: true,
  }),
};
function CameraWidget(props: WidgetProps<typeof settings>) {
  const entityId = () => props.config.entityIds[0] ?? "";
  const entity = useEntity(entityId);
  const engine = () => (props.config.streamEngine ?? "auto") as StreamEngine;

  const offline = () => {
    const s = entity()?.state;
    return s === null || s === undefined || s === "";
  };

  const sources = createMemo(() =>
    resolveSources({ entityId: entityId(), stream: entity()?.stream }, engine()),
  );

  const player = createCameraPlayer({
    entityId,
    sources,
    offline,
    refreshMs: () => (props.config.refreshInterval ?? 10) * 1000,
  });
  onCleanup(player.dispose);

  const widget = useWidget();

  const poster = createMemo(() => {
    const url = entity()?.picture;
    if (!url) return undefined;
    const n = player.nonce();
    return n > 0 ? `${url}${url.includes("?") ? "&" : "?"}_f=${n}` : url;
  });

  // Browsers refuse autoplay with sound, so every stream starts muted until a tap.
  const [muted, setMuted] = createSignal(true);

  const [sheetOpen, setSheetOpen] = createSignal(false);

  const facts = createMemo<CameraFacts>(() => {
    const e = entity();
    return {
      model: [e?.brand, e?.model].filter(Boolean).join(" ") || null,
      motionDetection: e?.motionDetection ?? null,
    };
  });

  return (
    <Widget
      sheetSize="full"
      sheet={() => {
        onSettled(() => {
          setSheetOpen(true);
          return () => setSheetOpen(false);
        });
        return (
          <CameraLiveView
            player={player}
            poster={poster}
            name={widget.name}
            muted={muted}
            setMuted={setMuted}
            facts={facts}
          />
        );
      }}
      debug={{
        status: player.status(),
        activeKind: player.activeKind(),
        sources: sources().map((s) => s.kind),
      }}
      tap={player.retry}
    >
      <Widget.Layer>
        <CameraView
          player={player}
          poster={poster}
          name={widget.name}
          active={() => !sheetOpen()}
          muted={muted}
          setMuted={setMuted}
        />
      </Widget.Layer>
    </Widget>
  );
}

export default defineWidget({
  manifest: {
    description: "A live view from one of your cameras",
    icon: "mdi:cctv",
    minSize: { w: 2, h: 2 },
    maxSize: { w: 12, h: 10 },
    examples: [
      {
        label: "Front Door",
        size: { w: 3, h: 2 },
        config: {
          entityIds: ["camera.front_door_camera"],
          streamEngine: "auto",
          refreshInterval: 10,
        },
      },
    ],
  },
  settings,
  migrate: { 2: dropTitle },
  component: CameraWidget,
});
