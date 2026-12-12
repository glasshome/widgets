import { field, type Infer } from "@glasshome/widget-sdk";
import { SAMPLES } from "./samples";

export const settings = {
  pictures: field.list(
    field.group(
      { image: field.image({ title: "Picture", presets: SAMPLES }) },
      { title: "Picture" },
    ),
    { title: "Pictures", max: 24, addLabel: "Add picture" },
  ),
  fit: field.choice(["cover", "contain"], {
    title: "Fit",
    labels: { cover: "Fill the frame", contain: "Show the whole picture" },
    default: "cover",
  }),
  interval: field.choice(["off", "10s", "30s", "1m", "5m"], {
    title: "Change every",
    description: "Off keeps one picture up until you swipe to the next.",
    labels: { "10s": "10 seconds", "30s": "30 seconds", "1m": "1 minute", "5m": "5 minutes" },
    default: "30s",
  }),
};

export type PictureFrameConfig = Infer<typeof settings>;
export type PictureFit = PictureFrameConfig["fit"];
export type ChangeInterval = PictureFrameConfig["interval"];
