import { useWidget } from "@glasshome/widget-sdk";
import { Show } from "solid-js";
import { SAMPLES } from "./samples";
import type { PictureFit } from "./types";

const SAMPLE_FILES: Record<string, string> = Object.fromEntries(
  Object.entries(SAMPLES).map(([name, sample]) => [sample.src, `${name}.webp`]),
);

export function FrameContent(props: { src: string; objectFit: PictureFit; onFailed: () => void }) {
  const widget = useWidget();
  const photo = () => {
    const file = SAMPLE_FILES[props.src];
    return file === undefined ? props.src : (widget.asset(file) ?? undefined);
  };
  return (
    <div class="frame-photo">
      <Show when={props.objectFit === "contain"}>
        <img src={photo()} alt="" class="frame-fill" aria-hidden="true" />
      </Show>
      <img
        src={photo()}
        alt=""
        style={{ "object-fit": props.objectFit }}
        onError={props.onFailed}
      />
    </div>
  );
}
