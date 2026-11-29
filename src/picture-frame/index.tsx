import {
  Carousel,
  type CarouselApi,
  CarouselContent,
  CarouselDots,
  CarouselItem,
  defineWidget,
  imageSrc,
  presetValue,
  useTranslation,
  useWidgetContext,
  useWidgetDialog,
  Widget,
  WidgetDialog,
} from "@glasshome/widget-sdk";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import { widgetDialogProps } from "../common";
import { FrameContent } from "./frame-content";
import { SAMPLES } from "./samples";
import { resolveSlideshow } from "./slideshow";
import { configSchema, type PictureFrameConfig } from "./types";
import "./picture-frame.css";
import en from "./locales/en.json";

const SAMPLE_CONFIG: PictureFrameConfig = { pictures: [], fit: "cover", interval: "30s" };

const picked = (...names: string[]): PictureFrameConfig => ({
  ...SAMPLE_CONFIG,
  pictures: names.map((name) => ({ image: presetValue(name) })),
});

function PictureFrameWidget(props: { config: PictureFrameConfig }) {
  const ctx = useWidgetContext();
  const { t } = useTranslation();
  const { setShowDialog, dialogProps } = useWidgetDialog();

  const sources = createMemo(() =>
    props.config.pictures.map((p) => ({ src: imageSrc(p.image, SAMPLES) })),
  );

  const chosenIds = createMemo(() => props.config.pictures.map((p) => p.image ?? "").join("|"));
  const [failed, setFailed] = createSignal<ReadonlySet<string>>(() => {
    chosenIds();
    return new Set<string>();
  });

  const view = createMemo(() =>
    resolveSlideshow(t, {
      pictures: sources(),
      samples: Object.values(SAMPLES).map((sample) => sample.src),
      fit: props.config.fit,
      interval: props.config.interval,
      failed: failed(),
    }),
  );

  const [api, setApi] = createSignal<CarouselApi>();
  createEffect(
    () => ({ count: view().slides.length, carousel: api() }),
    ({ count, carousel }) => {
      if (count > 0) carousel?.reInit();
    },
  );

  const markFailed = (src: string) =>
    setFailed((prev) => {
      const next = new Set(prev);
      next.add(src);
      return next;
    });

  return (
    <>
      <Widget variant="classic-glass">
        <Widget.Content>
          <Widget.Layer class="frame-layer">
            <Show
              when={view().slides.length > 1}
              fallback={
                <Show when={view().slides[0]}>
                  {(slide) => (
                    <FrameContent
                      src={slide().src}
                      objectFit={view().objectFit}
                      onFailed={() => markFailed(slide().src)}
                    />
                  )}
                </Show>
              }
            >
              <Carousel
                class="h-full"
                transition="fade"
                autoplay={view().autoplay}
                opts={{ loop: true }}
                setApi={setApi}
              >
                <CarouselContent class="h-full">
                  <For each={view().slides}>
                    {(slide) => (
                      <CarouselItem class="relative h-full">
                        <FrameContent
                          src={slide.src}
                          objectFit={view().objectFit}
                          onFailed={() => markFailed(slide.src)}
                        />
                      </CarouselItem>
                    )}
                  </For>
                </CarouselContent>
                <CarouselDots class="frame-dots from-background/70 absolute inset-x-0 bottom-0 bg-gradient-to-t to-transparent pt-6 pb-2" />
              </Carousel>
            </Show>
          </Widget.Layer>
          <Show when={view().note}>
            {(note) => (
              <div class="frame-note">
                <Widget.Chip icon="mdi:image-multiple-outline">
                  {note().label}
                  <span class="frame-note-hint"> · {note().hint}</span>
                </Widget.Chip>
              </div>
            )}
          </Show>
        </Widget.Content>
      </Widget>
      <WidgetDialog
        {...widgetDialogProps}
        {...dialogProps}
        title={t("picture-frame.name")}
        maxWidth="lg"
        configSchema={configSchema}
        config={props.config}
        onConfigSave={(config) => {
          ctx.updateConfig(config);
          setShowDialog(false);
        }}
      />
    </>
  );
}

export default defineWidget<PictureFrameConfig>({
  messages: en,
  manifest: {
    name: "Picture Frame",
    description: "Your own photos on the dashboard, one at a time or as a slideshow",
    icon: "mdi:image-frame",
    configVersion: 2,
    minSize: { w: 1, h: 1 },
    maxSize: { w: 12, h: 12 },
    defaultSize: { w: 2, h: 2 },
    sdkVersion: "^2.0.0",
    examples: [
      { label: "Sample photos", size: { w: 2, h: 2 }, config: SAMPLE_CONFIG },
      { label: "Your photo", size: { w: 3, h: 3 }, config: picked("dog") },
      { label: "Wide", size: { w: 4, h: 2 }, config: picked("coast", "meadow") },
      {
        label: "Portrait, whole picture",
        size: { w: 3, h: 3 },
        config: { ...picked("forest"), fit: "contain" },
      },
      { label: "Tall", size: { w: 2, h: 4 }, config: picked("forest") },
      { label: "Large", size: { w: 4, h: 4 }, config: picked("meadow", "dog") },
      { label: "Small", size: { w: 1, h: 1 }, config: picked("dog") },
    ],
  },
  configSchema,
  component: PictureFrameWidget,
});
