import { useTranslation, useWidget } from "@glasshome/widget-sdk";
import type { JSX } from "@solidjs/web";
import { createMemo, For, Show } from "solid-js";
import type { Ribbon } from "../_energy-shared/bands";
import { PART_COLOURS } from "../_energy-shared/colors";
import { Bands, Picture, Words } from "../_energy-shared/draw";
import { MISSING } from "../_energy-shared/formatting";
import { PYLON } from "../_energy-shared/pylon";
import type { Verdict } from "./verdict";
import { fitted, type GridPlan, gridPlan } from "./wires";
import {
  cleanFact,
  co2Fact,
  type Fact,
  percent,
  type Price,
  priceFact,
  verdictTexts,
  whyThatFits,
} from "./words";
import "./look.css";

const px = (value: number) => `${Math.round(value * 100) / 100}px`;

/** The narrowest place that holds a fact whole, in small and in full type. */
const LEAST = { clean: [0, 0], price: [40, 60], co2: [74, 83] } as const;

/** What the sensors say; a price or CO2 that was never picked is undefined, one that is silent is null. */
export interface GridNow {
  verdict: Verdict | null;
  price?: Price;
  co2?: number | null;
}

export const powerOf = (verdict: Verdict | null): "grid" | "fossil" =>
  verdict?.band === "dirty" ? "fossil" : "grid";

const ribbonsOf = (plan: GridPlan, w: number): Ribbon[] =>
  plan.wires.flatMap(({ line, width, lit }, i) =>
    lit
      ? {
          id: String(i),
          line,
          width,
          colour: "grid" as const,
          from: [0, 0] as const,
          to: [w, 0] as const,
          flat: true,
          along: "x" as const,
        }
      : [],
  );

function Wires(props: { plan: GridPlan; box: { w: number; h: number } }): JSX.Element {
  const widget = useWidget();
  const dark = createMemo(() =>
    props.plan.wires.flatMap((wire) => (wire.lit ? [] : wire.line.d)).join(""),
  );
  return (
    <div
      class="grid-wires"
      data-fade={props.plan.fade === undefined ? undefined : "true"}
      style={{ "--grid-fade": px(props.plan.fade ?? 0) }}
    >
      <svg
        class="en-bands"
        viewBox={`0 0 ${props.box.w} ${props.box.h}`}
        width={props.box.w}
        height={props.box.h}
        fill="none"
        aria-hidden="true"
      >
        <path
          d={dark()}
          stroke={PART_COLOURS.fossil[widget.colorScheme()]}
          stroke-width={1.6 * props.plan.scale}
          stroke-opacity="0.6"
        />
      </svg>
      <Bands bands={ribbonsOf(props.plan, props.box.w)} w={props.box.w} h={props.box.h} />
    </div>
  );
}

/** Is now a good time to use power: the answer, and the line it comes in on. */
export function GridFace(props: { grid: GridNow; box: { w: number; h: number } }): JSX.Element {
  const tools = useTranslation();
  const widget = useWidget();
  const verdict = () => props.grid.verdict;
  const cleanPct = createMemo(() => verdict()?.cleanPct ?? 0);
  const plan = createMemo(() =>
    props.box.w > 0 && props.box.h > 0 ? gridPlan(props.box, cleanPct()) : undefined,
  );
  const narrow = () => props.box.w < 360;
  const facts = (drawn: GridPlan): (Fact & { least: number })[] => {
    const { price, co2 } = props.grid;
    const small = narrow() || drawn.facts.some((spot) => spot.small);
    const known = verdict();
    const least = (key: keyof typeof LEAST) =>
      LEAST[key][drawn.facts[0]?.small ? 0 : 1] * drawn.scale;
    return [
      ...(known ? [{ ...cleanFact(tools, known.cleanPct, small), least: least("clean") }] : []),
      ...(price ? [{ ...priceFact(tools, price, small), least: least("price") }] : []),
      ...(co2 === undefined ? [] : [{ ...co2Fact(tools, co2), least: least("co2") }]),
    ];
  };
  const said = (drawn: GridPlan) => {
    const known = verdict();
    const { room, size, under } = drawn.head;
    if (!known) {
      const roomy = under === "why" && size !== "home-s";
      return {
        text: MISSING,
        size: roomy ? size : ("home-s" as const),
        lines: [tools.t("clean"), ...(roomy ? [tools.t("no-reading")] : [])],
      };
    }
    const wide = room / drawn.scale;
    const lines = {
      why: () => [whyThatFits(tools, known, wide, size === "home-s" ? 11.5 : 13)],
      share: () => [tools.t("clean-share", { share: percent(tools, known.cleanPct) })],
      nothing: () => [],
    }[under]();
    return { ...fitted(verdictTexts(tools, known.band), wide, size), lines };
  };
  return (
    <Show when={plan()}>
      {(drawn) => {
        const head = createMemo(() => said(drawn()));
        const near = () => drawn().towers.at(-1);
        const shown = createMemo(() => {
          const all = facts(drawn());
          return drawn().facts.flatMap((spot, i) => {
            const fact = all[i];
            return fact && spot.room >= fact.least ? [{ ...spot, fact }] : [];
          });
        });
        return (
          <div
            class="en-face"
            data-narrow={narrow() ? "true" : undefined}
            style={{ "--en-s": drawn().scale }}
          >
            <Show when={near()}>
              {(tower) => (
                <div
                  class="en-pool grid-pool"
                  style={{
                    "--en-c": PART_COLOURS[powerOf(verdict())][widget.colorScheme()],
                    left: px(tower().x),
                    top: px(tower().y),
                    width: px(tower().h * 1.1),
                    height: px(tower().h * 1.1),
                  }}
                />
              )}
            </Show>
            <Wires plan={drawn()} box={props.box} />
            <For each={drawn().towers} keyed={(tower) => tower.depth}>
              {(tower) => (
                <div class="en-pylon" data-depth={tower().depth}>
                  <Picture
                    of={PYLON}
                    x={tower().x}
                    y={tower().y}
                    w={tower().h * PYLON.ratio}
                    idle={verdict() === null}
                  />
                </div>
              )}
            </For>
            <Words
              value={head().text}
              lines={head().lines}
              x={drawn().head.x}
              y={drawn().head.y}
              side="left"
              room={drawn().head.room}
              size={head().size}
            />
            <For each={shown()} keyed={false}>
              {(spot) => (
                <Words
                  value={spot().fact.value}
                  unit={spot().fact.unit}
                  lines={[spot().fact.line]}
                  x={spot().x}
                  y={spot().y}
                  side="left"
                  room={spot().room}
                  size={spot().small ? "s" : undefined}
                />
              )}
            </For>
          </div>
        );
      }}
    </Show>
  );
}
