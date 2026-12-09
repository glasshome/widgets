import { useWidget } from "@glasshome/widget-sdk";
import { createMemo, For, Show } from "solid-js";
import "./cover.css";

type Point = readonly [number, number];
type Quad = { tl: Point; tr: Point; br: Point; bl: Point };

export type CoverKind = "blind" | "curtain" | "shutter" | "garage";

/** Maps the unit square onto the quad the Blender script projected, in percent of the image. */
function projector(quad: Quad) {
  const [x0, y0] = quad.tl;
  const [x1, y1] = quad.tr;
  const [x2, y2] = quad.br;
  const [x3, y3] = quad.bl;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3;
  const sy = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det;
  const h = (dx1 * sy - sx * dy1) / det;
  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + h * x3;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + h * y3;
  return (u: number, v: number): Point => {
    const w = g * u + h * v + 1;
    return [((a * u + b * v + x0) / w) * 100, ((d * u + e * v + y0) / w) * 100];
  };
}

const polygon = (points: Point[]) =>
  // ui-text-ok: css clip-path
  `polygon(${points.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(", ")})`;

/** The caller imports only the stills it can show, so a widget ships only those files. */
export type CoverStill = { file: string; aspect: number; quad: Quad };

/** A panel drawn down from the quad's top edge; `seams` run across it, as shares of its height. */
type Roller = { seams: number[]; rail: number; headrail: boolean };
type At = (u: number, v: number) => Point;

const seams = (count: number) => Array.from({ length: count - 1 }, (_, i) => (i + 1) / count);

const ROLLERS: Record<Exclude<CoverKind, "curtain">, Roller> = {
  blind: { seams: seams(22), rail: 0.025, headrail: true },
  shutter: { seams: seams(16), rail: 0.03, headrail: false },
  garage: { seams: seams(4), rail: 0.02, headrail: false },
};

const FOLDS = Array.from({ length: 8 }, (_, i) => i);
const SIDES = ["left", "right"] as const;
const CLOSED_PANEL = 0.52;
const GATHERED_PANEL = 0.13;

export function CoverArt(props: { kind: CoverKind; still: CoverStill; closed: number }) {
  const widget = useWidget();
  const share = () => Math.min(100, Math.max(0, props.closed)) / 100;
  const at = createMemo(() => projector(props.still.quad));
  const rollerFor = () => {
    const kind = props.kind;
    return kind === "curtain" ? undefined : ROLLERS[kind];
  };
  return (
    <div
      class="cover-art"
      data-kind={props.kind}
      style={{ "aspect-ratio": String(props.still.aspect), "--art-aspect": props.still.aspect }}
    >
      <Show when={widget.asset(props.still.file)}>{(src) => <img src={src()} alt="" />}</Show>
      <Show when={rollerFor()} keyed fallback={<Curtain at={at()} open={1 - share()} />}>
        {(roller) => <RollerPanel roller={roller} at={at()} share={share()} />}
      </Show>
    </div>
  );
}

function RollerPanel(props: { roller: Roller; at: At; share: number }) {
  const at = (u: number, v: number) => props.at(u, v);
  const edge = () => {
    const { rail, headrail } = props.roller;
    return headrail ? rail + props.share * (1 - rail) : props.share;
  };
  const panel = () => polygon([at(0, 0), at(1, 0), at(1, edge()), at(0, edge())]);
  const rail = () => {
    const top = Math.max(0, edge() - props.roller.rail);
    return polygon([at(0, top), at(1, top), at(1, edge()), at(0, edge())]);
  };
  return (
    <>
      <div class="cover-panel" style={{ "clip-path": panel() }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <For each={props.roller.seams}>
            {(v) => {
              const [x1, y1] = at(0, v);
              const [x2, y2] = at(1, v);
              return (
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  class="cover-seam"
                  vector-effect="non-scaling-stroke"
                />
              );
            }}
          </For>
        </svg>
      </div>
      <div class="cover-rail" style={{ "clip-path": rail() }} />
    </>
  );
}

function Curtain(props: { at: At; open: number }) {
  const width = () => CLOSED_PANEL - (CLOSED_PANEL - GATHERED_PANEL) * props.open;
  const fold = (i: number, side: (typeof SIDES)[number]) => {
    const from = (width() * i) / FOLDS.length;
    const to = (width() * (i + 1)) / FOLDS.length;
    const [u0, u1] = side === "left" ? [from, to] : [1 - to, 1 - from];
    const at = props.at;
    return polygon([at(u0, 0), at(u1, 0), at(u1, 1), at(u0, 1)]);
  };
  return (
    <For each={SIDES}>
      {(side) => (
        <For each={FOLDS}>
          {(i) => <div class="cover-fold" style={{ "clip-path": fold(i, side) }} />}
        </For>
      )}
    </For>
  );
}
