import { useWidget } from "@glasshome/widget-sdk";
import { Show } from "solid-js";
import "./strip.css";

/**
 * Object art rendered in Blender as a horizontal strip of frames (scripts/widget-art/blender).
 * Changing `end` steps through the frames: the first frame is the resting state, the last the other.
 */
export function ArtStrip(props: {
  strip: { file: string; frames: number; aspect: number };
  end: boolean;
}) {
  const widget = useWidget();
  return (
    <div
      class="art-strip"
      data-end={props.end ? "true" : undefined}
      style={{
        "aspect-ratio": String(props.strip.aspect),
        "--art-aspect": props.strip.aspect,
        "--strip-frames": props.strip.frames,
      }}
    >
      <Show when={widget.asset(props.strip.file)}>{(src) => <img src={src()} alt="" />}</Show>
    </div>
  );
}
