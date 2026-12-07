import {
  type EntityView,
  Sheet,
  useEntityCommand,
  useTranslation,
  useWidgetState,
  Widget,
  z,
} from "@glasshome/widget-sdk";
import { createEffect, createSignal, Show } from "solid-js";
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
    presets()
      .find((p) => p.css === css)
      ?.apply();
  };

  // A drag of the bar or the disc leaves the presets; a colour dragged to joins the recent ones.
  let draggedColour = false;
  createEffect(
    () => [temperature.dragging(), colour.dragging()] as const,
    ([kelvin, disc]) => {
      if (kelvin || disc) setActive(undefined);
      if (disc) draggedColour = true;
      else if (draggedColour) {
        draggedColour = false;
        const c = colour.value();
        if (c) setRecent((list) => rememberColour([Math.round(c.h), Math.round(c.s)], list));
      }
    },
  );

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
        <Widget.Choice
          label={t("common.light-colour.presets")}
          value={active()}
          options={presets().map((p) => ({ value: p.css, label: p.label, swatch: p.css }))}
          onChange={pick}
        />
        <Show when={anyTemperature()}>
          <Sheet.Control command={temperature} label={t("common.light-colour.white")} />
        </Show>
        <Show when={anyColour()}>
          <Sheet.Control command={colour} label={t("common.light-colour.title")} />
        </Show>
        <Show when={reach()}>
          {(line) => <p class="text-muted-foreground text-xs">{line()}</p>}
        </Show>
      </Sheet.Section>
    </Show>
  );
}
