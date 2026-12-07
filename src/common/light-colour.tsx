import {
  ColorDisc,
  type EntityView,
  Sheet,
  SwatchPicker,
  TemperatureBar,
  useEntityCommand,
  useTranslation,
  useWidgetState,
  z,
} from "@glasshome/widget-sdk";
import { createMemo, createSignal, Show } from "solid-js";
import { fire } from "./command";

const RECENT_MAX = 4;

interface White {
  id: string;
  labelKey: string;
  kelvin: number;
  color: string;
  hue: number;
  saturation: number;
}

// Warm to cool; a colour-only lamp gets the hue and saturation instead.
const WHITES: White[] = [
  {
    id: "warm",
    labelKey: "common.light-colour.warm-white",
    kelvin: 2200,
    color: "#ffb35a",
    hue: 25,
    saturation: 92,
  },
  {
    id: "soft",
    labelKey: "common.light-colour.soft-white",
    kelvin: 2700,
    color: "#ffd79a",
    hue: 36,
    saturation: 64,
  },
  {
    id: "neutral",
    labelKey: "common.light-colour.neutral-white",
    kelvin: 4000,
    color: "#fff1dc",
    hue: 44,
    saturation: 36,
  },
  {
    id: "cool",
    labelKey: "common.light-colour.cool-white",
    kelvin: 6000,
    color: "#dfeeff",
    hue: 214,
    saturation: 28,
  },
];

const STARTER_COLOURS: [number, number][] = [
  [5, 70],
  [330, 62],
  [262, 60],
  [216, 75],
];

const takesColour = (e: EntityView) => e.can.color === true;
const takesTemperature = (e: EntityView) => e.can.colorTemp === true;
export const takesWhite = (e: EntityView) => takesColour(e) || takesTemperature(e);
export const effectsOf = (e: EntityView) => (e.can.effect ? (e.options.effect ?? []) : []);

const hsCss = (h: number, s: number) => `hsl(${h} 100% ${100 - s / 2}%)`;

const RecentColoursSchema = z.array(z.tuple([z.number(), z.number()])).max(RECENT_MAX);

function rememberColour(hs: [number, number], list: [number, number][]): [number, number][] {
  const near = (a: [number, number]) => Math.abs(a[0] - hs[0]) < 8 && Math.abs(a[1] - hs[1]) < 8;
  return [hs, ...list.filter((c) => !near(c))].slice(0, RECENT_MAX);
}

export function LightColour(props: { lamps: readonly EntityView[] }) {
  const { t } = useTranslation();

  // Lamps in scope that can take the change and are on, or every capable one when none is.
  const targets = (can: (e: EntityView) => boolean) => () => {
    const anyOn = props.lamps.some((e) => e.state === "on");
    return props.lamps.filter((e) => can(e) && (!anyOn || e.state === "on"));
  };
  const temperatureLamps = targets(takesTemperature);
  const colourOnlyLamps = targets((e) => takesColour(e) && !takesTemperature(e));
  const colourLamps = targets(takesColour);
  const temperature = useEntityCommand(temperatureLamps, "colorTemp");
  const colourOnly = useEntityCommand(colourOnlyLamps, "color");
  const colour = useEntityCommand(colourLamps, "color");

  const [recent, setRecent] = useWidgetState("recentColours", RecentColoursSchema, []);
  const colours = () => (recent().length ? recent() : STARTER_COLOURS);
  const [active, setActive] = createSignal<string>();

  const sendWhite = (w: White) => {
    if (temperatureLamps().length) fire(temperature.run(w.kelvin));
    if (colourOnlyLamps().length) fire(colourOnly.run({ h: w.hue, s: w.saturation }));
  };
  const sendColour = (hs: [number, number]) => {
    if (colourLamps().length) fire(colour.run({ h: hs[0], s: hs[1] }));
    setRecent((list) => rememberColour(hs, list));
  };

  const presets = () => [
    ...WHITES.map((w) => ({ css: w.color, label: t(w.labelKey), apply: () => sendWhite(w) })),
    ...colours().map(([h, sat]) => ({
      css: hsCss(h, sat),
      label: t("common.light-colour.colour-preset", { hue: h, saturation: sat }),
      apply: () => sendColour([h, sat]),
    })),
  ];
  const pick = (css: string) => {
    setActive(css);
    setDragged(undefined);
    setDraggedKelvin(undefined);
    presets()
      .find((p) => p.css === css)
      ?.apply();
  };

  const lampHs = createMemo(() => {
    const color = props.lamps.find((e) => takesColour(e) && e.state === "on")?.color;
    return color && ([color.h, color.s] as [number, number]);
  });
  // A released drag stays shown until the lamp reports back, so the thumb never jumps to the old value.
  const [dragged, setDragged] = createSignal<{ h: number; s: number } | undefined>(
    () => void lampHs(),
  );
  const shownColour = () => {
    const d = dragged();
    if (d) return d;
    const hs = lampHs();
    return { h: Math.round(hs?.[0] ?? 36), s: Math.round(hs?.[1] ?? 42) };
  };
  const endDrag = (c: { h: number; s: number }) => {
    setActive(undefined);
    sendColour([Math.round(c.h), Math.round(c.s)]);
  };

  const lampKelvin = createMemo(
    () => props.lamps.find((e) => takesTemperature(e) && e.state === "on")?.colorTemp,
  );
  const [draggedKelvin, setDraggedKelvin] = createSignal<number | undefined>(
    () => void lampKelvin(),
  );
  const kelvin = () => draggedKelvin() ?? lampKelvin() ?? 2700;
  const kelvinRange = () => {
    const lamps = props.lamps.filter(takesTemperature);
    const lows = lamps.map((e) => e.range.colorTemp?.min);
    const highs = lamps.map((e) => e.range.colorTemp?.max);
    const min = Math.min(...lows.filter((v): v is number => typeof v === "number"));
    const max = Math.max(...highs.filter((v): v is number => typeof v === "number"));
    return { min: Number.isFinite(min) ? min : 2000, max: Number.isFinite(max) ? max : 6500 };
  };
  const sendKelvin = (k: number) => {
    setActive(undefined);
    if (temperatureLamps().length) fire(temperature.run(k));
  };

  const anyColour = () => props.lamps.some(takesColour);
  const anyTemperature = () => props.lamps.some(takesTemperature);
  const anyWhite = () => props.lamps.some(takesWhite);
  const reach = () => {
    const whiteCapable = props.lamps.filter(takesWhite).length;
    const colourCapable = props.lamps.filter(takesColour).length;
    return colourCapable < whiteCapable
      ? t("common.light-colour.reach", { colour: colourCapable, white: whiteCapable })
      : undefined;
  };

  return (
    <Show when={anyWhite()}>
      <Sheet.Section label={t("common.light-colour.title")}>
        <SwatchPicker
          value={active() ?? null}
          colors={presets().map((p) => p.css)}
          labelOf={(_, i) => presets()[i]?.label ?? ""}
          onChange={pick}
          aria-label={t("common.light-colour.presets")}
        />
        <Show when={anyTemperature()}>
          <TemperatureBar
            value={kelvin()}
            min={kelvinRange().min}
            max={kelvinRange().max}
            onChange={setDraggedKelvin}
            onChangeEnd={(k) => {
              setDraggedKelvin(k);
              sendKelvin(k);
            }}
            aria-label={t("common.light-colour.white")}
          />
        </Show>
        <Show when={anyColour()}>
          <ColorDisc
            class="mx-auto"
            size={240}
            value={shownColour()}
            onChange={setDragged}
            onChangeEnd={(c) => {
              setDragged(c);
              endDrag(c);
            }}
          />
        </Show>
        <Show when={reach()}>
          {(line) => <p class="text-muted-foreground text-xs">{line()}</p>}
        </Show>
      </Sheet.Section>
    </Show>
  );
}
