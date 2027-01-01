import { curl, glide, pack, type Ribbon } from "../_energy-shared/bands";
import type { EnergyTools } from "../_energy-shared/formatting";
import { BATTERY, PANELS, PYLON } from "../_energy-shared/sources";
import { clamp, EDGE, smallBalance, stackBalance, wideBalance, wordsWidth } from "./balance";
import {
  along,
  eachLength,
  type Frame,
  grown,
  grownBy,
  mix,
  SMALL,
  STACK,
  wideFrame,
} from "./frames";
import { added, type HomeNow, PARTS, type Source, shares, type Use } from "./home";
import type { NodeType } from "./node-model";
import { devicePicture, HOUSE } from "./pictures";
import { cleanLine, deviceWords, type Place, type Said, sourceWords } from "./words";

export type Tier = "line" | "small" | "stack" | "wide";

/** Centre and size. */
export interface At {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Spot {
  id: string;
  at: At;
  /** `side` is the edge `x` names, `room` how wide the words may get. */
  words: { x: number; y: number; side: "left" | "right"; room: number };
}

interface SourceSpot extends Spot {
  said: Said;
}

export interface FlowPlan {
  tier: Tier;
  textSize: "s" | "m";
  /** Type and pictures together, 1 to 1.3. */
  scale: number;
  /** The home as this size tells it: sources of one kind may be one row. */
  home: HomeNow;
  house: At;
  sources: SourceSpot[];
  uses: Spot[];
  /** The uses that have no row of their own. */
  more?: {
    ids: string[];
    watts: number;
    spot: Spot;
    pictures: { type: NodeType; icon: string; on: boolean; at: At }[];
  };
  bands: Ribbon[];
  /** Under the words of a line: the shares side by side. */
  bar?: { x: number; w: number; narrow: boolean };
}

interface Box {
  w: number;
  h: number;
}

const SOURCES_THAT_FIT = 3;
const ROW_ALONE = 70;
const SMALL_EDGE = 5;
/** The rows under a small drawing stand this much closer to it than to the edge below. */
const LIFT = 5;
/** Under this a row holds a number and one line. */
const ROW_OF_THREE_LINES = 60;
/** What a small drawing's words keep, whatever they say now. */
const SMALL_WORDS = { s: 52, m: 62 };
const LINE = { height: 110, tight: 240, narrow: 180 };
/** A long line: what the home's number takes, a source's words, and the pictures beside them. */
const NAMED = { from: 250, number: 76, words: 52, air: 4 };
const TINY: Pick<Frame, "panels" | "pylon" | "battery" | "other"> = {
  panels: 24,
  pylon: 11,
  battery: 12,
  other: 18,
};
/** The narrowest box that shows devices beside its sources, and the narrowest with sources alone. */
const STACKED = { from: 360, flat: 290 };
/** The width the stack is drawn at; `least` is where its lengths stop shrinking. */
const DRAWN = { w: 408, least: 302 };
/** The middle of the house's front below its centre, as a share of its height. */
const WALL = 0.14;

const sum = (values: readonly number[]) => values.reduce((all, value) => all + value, 0);

export function tierOf(w: number, h: number): Tier {
  if (h < LINE.height) return "line";
  if (w >= 500 && h >= 200) return "wide";
  return w >= STACKED.from || (w >= STACKED.flat && h < 200) ? "stack" : "small";
}

const inOrder = (sources: readonly Source[]) =>
  [...sources].sort((a, b) => PARTS.indexOf(a.part) - PARTS.indexOf(b.part));

const moving = (source: Source) =>
  source.missing ? Number.POSITIVE_INFINITY : Math.max(source.inW, source.outW);

function busiest(home: HomeNow): HomeNow {
  const kept = new Set(
    [...home.sources].sort((a, b) => moving(b) - moving(a)).slice(0, SOURCES_THAT_FIT),
  );
  return { ...home, sources: home.sources.filter((source) => kept.has(source)) };
}

/** Buying and selling at once is one number where there is one line for it. */
const netted = (home: HomeNow): HomeNow => ({
  ...home,
  sources: home.sources.map((source) => {
    if (source.part !== "grid") return source;
    const net = source.inW - source.outW;
    return { ...source, inW: Math.max(0, net), outW: Math.max(0, -net) };
  }),
});

/** Middles of `count` rows around `mid`. */
const rowsAround = (mid: number, count: number, pitch: number) =>
  Array.from({ length: count }, (_, i) => mid + (i - (count - 1) / 2) * pitch);

/** A band's width for its watts: `thick` for a home drawing 3.6 kW or more, less below. */
function widthFor(sources: readonly Source[], thick: number): (watts: number) => number {
  const all = sum(sources.filter((source) => !source.missing).map((source) => source.inW));
  const per = all > 0 ? (thick * Math.min(1, Math.sqrt(all / 3600))) / all : 0;
  return (watts) => (watts > 0 ? Math.max(4, watts * per) : 0);
}

const houseAt = (x: number, y: number, w: number): At => ({ x, y, w, h: w / HOUSE.ratio });

/** Between a source's picture and its words, at the least. */
const TO_WORDS = 3;
const ANY: Box = { w: Number.POSITIVE_INFINITY, h: Number.POSITIVE_INFINITY };

/** A source's picture at the frame's width, or as large as the `room` around its middle holds. */
function sourcePicture(part: Source["part"], frame: typeof TINY, room = ANY): Box {
  const [wide, ratio] = {
    sun: [frame.panels, PANELS.ratio] as const,
    grid: [frame.pylon, PYLON.ratio] as const,
    cell: [frame.battery, BATTERY.ratio] as const,
    other: [frame.other, 1] as const,
  }[part];
  const w = Math.min(wide, room.w, room.h * ratio);
  return { w, h: w / ratio };
}

function devicePlace(type: NodeType, size: number): Box {
  const picture = devicePicture(type);
  if (!picture) return { w: size * 0.8, h: size * 0.8 };
  const w = Math.min(size, size * 0.92 * picture.ratio);
  return { w, h: w / picture.ratio };
}

/** The devices that get a row, and the ones that share the last; a single row is the widest's alone. */
function seated(uses: readonly Use[], fit: number): { shown: Use[]; rest: Use[]; rows: number } {
  const over = uses.length > fit;
  const shown = uses.slice(0, over && fit > 1 ? fit - 1 : fit);
  const rest = fit > 1 ? uses.slice(shown.length) : [];
  return { shown, rest, rows: shown.length + (rest.length > 0 ? 1 : 0) };
}

interface Scene {
  tier: Exclude<Tier, "line">;
  textSize: "s" | "m";
  scale: number;
  box: Box;
  home: HomeNow;
  frame: Frame;
  houseY: number;
  /** The sources' rows; a lone one sits level with the house instead. */
  rows: { ys: number[]; pitch: number };
  uses: ReturnType<typeof seated>;
  useYs: number[];
  thick: number;
}

/** How wide a source's words may get. */
const sourceRoom = ({ tier, frame }: Scene) =>
  frame.pictures - frame.words - (tier === "small" ? SMALL_EDGE : EDGE);

function placeOf(scene: Scene): Place {
  const { home, tier, scale } = scene;
  const clean = isClose(scene) ? undefined : home.clean;
  return { tier, clean, room: sourceRoom(scene) / scale };
}

/**
 * The drawing moved so the words, as wide as they are, leave both sides as clear. What comes and
 * goes by the minute (how clean the grid is, which device has a row) counts even while it is away.
 */
function balanced(scene: Scene, said: readonly Said[], tools: EnergyTools): Scene {
  const { tier, textSize, scale, frame, box, uses } = scene;
  const covered = (lines: readonly string[]) => wordsWidth(lines, textSize) * scale;
  const captions = [...said.flatMap(({ lines }) => lines), ...cleanLine(tools, placeOf(scene))];
  const sources = Math.min(covered(captions), sourceRoom(scene));
  const names =
    uses.rows > 0
      ? covered(scene.home.uses.flatMap((use) => deviceWords(tools, use).lines))
      : undefined;
  const placed = {
    small: () => smallBalance(frame, box.w, { sources }, SMALL_WORDS[textSize] + SMALL_EDGE),
    stack: () => stackBalance(frame, box.w, { sources, names }),
    wide: () => wideBalance(frame, box.w, { sources, names }),
  };
  return { ...scene, frame: placed[tier]() };
}

function sourceSpots(scene: Scene, said: readonly Said[], wall: number): SourceSpot[] {
  const { home, frame, rows } = scene;
  const room = { w: (frame.words - TO_WORDS) * 2, h: rows.pitch - 4 };
  return home.sources.map((source, i) => {
    const y = home.sources.length === 1 ? wall : (rows.ys[i] ?? 0);
    const x = frame.pictures - frame.words;
    return {
      id: source.id,
      at: { x: frame.pictures, y, ...sourcePicture(source.part, frame, room) },
      words: { x, y, side: "right", room: sourceRoom(scene) },
      said: said[i] ?? { value: "", lines: [] },
    };
  });
}

function useSpot(scene: Scene, id: string, at: Box, row: number): Spot {
  const { frame, box, useYs } = scene;
  const y = useYs[row] ?? 0;
  const x = frame.devices + frame.deviceWords;
  return {
    id,
    at: { x: frame.devices, y, ...at },
    words: { x, y, side: "left", room: box.w - x - EDGE },
  };
}

const MORE_H = 0.64;
/** The share of its height a picture hides a band's square end behind. */
const HIDES = 0.8;

/** Two small pictures share the place of one. */
function restOf(scene: Scene): Pick<NonNullable<FlowPlan["more"]>, "spot" | "pictures"> {
  const { frame, uses } = scene;
  const box = { w: frame.device * 1.3, h: frame.device * MORE_H };
  const spot = useSpot(scene, "more", box, uses.shown.length);
  const pictures = uses.rest.slice(0, 2).map(({ type, icon, on }, i) => {
    const x = spot.at.x + (i === 0 ? -1 : 1) * frame.device * 0.33;
    return { type, icon, on, at: { x, y: spot.at.y, ...devicePlace(type, box.h) } };
  });
  return { spot, pictures };
}

function sourceBands(scene: Scene, house: At, wall: number, spots: readonly Spot[]): Ribbon[] {
  const { home, frame, scale, thick, tier } = scene;
  const width = widthFor(home.sources, thick);
  const given = shares(home.sources);
  const yOf = (id: string) => spots.find((spot) => spot.id === id)?.at.y ?? 0;
  const x = frame.pictures;
  const close = tier === "small" ? 0.5 : 1;

  const between = given.flatMap(({ from, to, watts }): Ribbon[] => {
    const target = home.sources.find((source) => source.id === to);
    if (!target) return [];
    const sold = target.part === "grid";
    const [top, low] = [yOf(from), yOf(to)];
    const above = !sold ? 0 : (target.inW > 0 ? 18 : 6) * scale * close;
    const start = x + 20 * scale * close;
    return [
      {
        id: `${from}-${to}`,
        line: curl(
          [start, top + 5 * scale * close],
          [x + 4 * scale * close, low - above],
          sold ? frame.sell : frame.charge,
        ),
        width: width(watts),
        colour: "sun",
        from: [start, top],
        to: [x + 4 * scale * close, low],
        along: "y",
        ...(sold ? { open: "end" as const } : {}),
      },
    ];
  });

  const intoHome = home.sources.map(
    (source) => given.find((share) => share.from === source.id && share.to === "home")?.watts ?? 0,
  );
  const ends = pack(wall, frame.gap, intoHome.map(width));
  const lip = (house.w * 8) / 136;
  const arrive = house.x - house.w / 2;
  const toHome = home.sources.flatMap((source, i): Ribbon[] => {
    const [watts, y, end] = [intoHome[i], yOf(source.id), ends[i]];
    if (watts <= 0) return [];
    const sun = source.part === "sun";
    return [
      {
        id: `${source.id}-home`,
        line: glide(
          [x, y - (sun ? 2 * scale * close : 0)],
          [arrive + lip, end],
          sun ? frame.sunRun : frame.run,
        ),
        width: width(watts),
        colour: source.part,
        from: [x, y],
        to: [arrive, end],
        along: "x",
        ...(source.part === "grid" ? { open: "start" as const } : {}),
      },
    ];
  });
  return [...between, ...toHome];
}

function useBands(scene: Scene, house: At, wall: number): Ribbon[] {
  const { home, frame, uses, useYs, thick, scale } = scene;
  const width = widthFor(home.sources, thick);
  const rows = uses.shown.map((use) => ({ id: use.id, watts: use.on ? use.watts : 0 }));
  if (uses.rest.length > 0) {
    rows.push({ id: "more", watts: sum(uses.rest.map((use) => (use.on ? use.watts : 0))) });
  }
  const starts = pack(
    wall,
    frame.useGap,
    rows.map((row) => width(row.watts)),
  );
  const leave = house.x + house.w / 2;
  const lip = (house.w * 8) / 136;
  const highOf = (i: number) => {
    const use = uses.shown[i];
    return use ? devicePlace(use.type, frame.device).h : frame.device * MORE_H;
  };
  return rows.flatMap(({ id, watts }, i): Ribbon[] => {
    const [start, y] = [starts[i], useYs[i]];
    if (watts <= 0) return [];
    const thicker = width(watts) > highOf(i) * HIDES;
    return [
      {
        id: `home-${id}`,
        line: glide([leave - lip, start], [frame.devices - 4 * scale, y], frame.useRun),
        width: width(watts),
        colour: "use",
        from: [leave, start],
        to: [frame.devices - 14 * scale, y],
        open: thicker ? "into" : undefined,
        along: "x",
      },
    ];
  });
}

const isClose = ({ rows, scale }: Scene) => rows.pitch / scale < ROW_OF_THREE_LINES;

function drawn(asked: Scene, tools: EnergyTools): FlowPlan {
  const netting = isClose(asked) ? { ...asked, home: netted(asked.home) } : asked;
  const place = placeOf(netting);
  const said = netting.home.sources.map((source) => sourceWords(tools, source, place));
  const scene = balanced(netting, said, tools);
  const { tier, textSize, scale, home, frame, uses } = scene;
  const house = houseAt(frame.house, scene.houseY, frame.houseW);
  const wall = scene.houseY + house.h * WALL;
  const sources = sourceSpots(scene, said, wall);
  return {
    tier,
    textSize,
    scale,
    home,
    house,
    sources,
    uses: uses.shown.map((use, i) =>
      useSpot(scene, use.id, devicePlace(use.type, frame.device), i),
    ),
    more:
      uses.rest.length > 0
        ? {
            ids: uses.rest.map((use) => use.id),
            watts: sum(uses.rest.map((use) => use.watts)),
            ...restOf(scene),
          }
        : undefined,
    bands: [
      ...sourceBands(scene, house, wall, sources),
      ...(tier === "wide" ? useBands(scene, house, wall) : []),
    ],
  };
}

/** The sources of a long line, spread to its end, without their pictures where those crowd it. */
function lineSpots(
  sources: readonly Source[],
  { x, y, room }: { x: number; y: number; room: number },
  tools: EnergyTools,
): SourceSpot[] {
  const { words, air } = NAMED;
  const pictures = sources.map(({ part }) => sourcePicture(part, TINY));
  const spare = (wide: number) => (room - wide - sources.length * words) / sources.length;
  const pictured = spare(sum(pictures.map(({ w }) => w + air)));
  const gap = pictured >= air ? pictured : spare(0);
  let end = x;
  return sources.map((source, i) => {
    const at = pictured >= air ? (pictures[i] ?? { w: 0, h: 0 }) : { w: 0, h: 0 };
    const start = end + gap;
    const text = start + (at.w > 0 ? at.w + air : 0);
    end = text + words;
    return {
      id: source.id,
      at: { x: start + at.w / 2, y, ...at },
      words: { x: text, y, side: "left", room: words },
      said: sourceWords(tools, source, { tier: "line", room: words }),
    };
  });
}

function line(all: HomeNow, box: Box, tools: EnergyTools): FlowPlan {
  const w = clamp((box.w * 62) / 196 - (box.w < LINE.narrow ? 8 : 0), 40, 62);
  const [edge, gap] = box.w < LINE.narrow ? [12, 6] : [16, 12];
  const house = houseAt(box.w - edge + 2 - w / 2, box.h / 2, w);
  const room = house.x - w / 2 - edge - gap;
  const named = room >= NAMED.from;
  const home = named ? busiest(netted(all)) : all;
  return {
    tier: "line",
    textSize: "s",
    scale: 1,
    home,
    house,
    sources: named
      ? lineSpots(
          home.sources,
          { x: edge + NAMED.number, y: box.h / 2 - 4, room: room - NAMED.number },
          tools,
        )
      : [],
    uses: [],
    bands: [],
    bar: { x: edge, w: room, narrow: box.w < LINE.tight },
  };
}

function small(all: HomeNow, box: Box): Scene {
  const home = busiest(netted(all));
  const k = clamp(Math.min(box.w / 196, box.h / 156), 0.78, 1.5);
  const textSize = k >= 1.35 ? "m" : "s";
  const [row, drawing] = textSize === "m" ? [47, 138] : [38, 156];
  const space = box.h - drawing * k - EDGE;
  const uses = seated(home.uses, Math.max(0, Math.floor(space / row)));
  const under = uses.rows > 0 ? uses.rows * row + EDGE : 0;
  const high = Math.min(box.h - under, 156 * k * 1.5);
  const top = (box.h - high - under) / 2;

  const sized = eachLength(SMALL, (value) => value * k);
  const left = Math.max((box.w - 196 * k) / 2, EDGE + 49 - (sized.pictures - sized.words));
  const right = Math.min(sized.house + left, box.w - 6 - sized.houseW / 2);
  const frame: Frame = {
    ...sized,
    pictures: sized.pictures + left,
    devices: sized.pictures + left,
    device: SMALL.device,
    house: right,
  };
  const count = home.sources.length;
  const pitch = ((count > 2 ? 46 : 64) / 156) * high;
  const selling = home.sources.some((source) => source.part === "grid" && source.outW > 0);
  return {
    tier: "small",
    textSize,
    scale: 1,
    box,
    home,
    frame,
    houseY: top + high / 2,
    rows: { ys: rowsAround(top + high / 2, count, pitch), pitch },
    uses,
    useYs: uses.rows > 0 ? rowsAround(top + high + under / 2 - LIFT, uses.rows, row) : [],
    thick: (selling ? 13 : 18) * k,
  };
}

const STACK_PITCH = {
  two: [
    [110, 45],
    [156, 64],
    [242, 98],
    [328, 148],
  ],
  three: [
    [110, 32],
    [156, 46],
    [242, 76],
    [328, 106],
  ],
} as const;

const tallEnough = (h: number) => h >= 420;

/** One row per source where rows stay roomy, one per kind elsewhere. */
function sourceRows(all: HomeNow, box: Box, tools: EnergyTools): HomeNow {
  const roomy = (box.h - 16) / Math.max(1, all.sources.length) >= ROW_ALONE;
  const own = (tierOf(box.w, box.h) === "wide" || tallEnough(box.h)) && roomy;
  const home = own ? all : added(all, tools);
  return { ...home, sources: inOrder(home.sources) };
}

function stack(all: HomeNow, box: Box): Scene {
  const tall = tallEnough(box.h);
  const home = tall ? all : busiest(all);
  const row = 47;
  const tight = clamp((DRAWN.w - box.w) / (DRAWN.w - DRAWN.least), 0, 1);
  const houseW = box.h >= 300 || home.uses.length === 0 || box.h < 200 ? 136 : 126;
  const house = Math.min(houseW - 30 * tight, (box.h - 24) * HOUSE.ratio);
  const high = house / HOUSE.ratio;
  const fit = box.w < STACKED.from ? 0 : Math.floor((box.h - high - 40) / row);
  const uses = seated(home.uses, Math.max(0, fit));
  const group = high + (uses.rows > 0 ? 10 + uses.rows * row : 0);
  const houseY = (box.h - group) / 2 + high / 2;
  const right = box.w - DRAWN.w;
  const count = home.sources.length;
  const pitch = tall
    ? Math.min(count > 2 ? 106 : 148, (box.h - 16) / Math.max(1, count))
    : along(box.h, count > 2 ? STACK_PITCH.three : STACK_PITCH.two);
  return {
    tier: "stack",
    textSize: "m",
    scale: 1,
    box,
    home,
    frame: {
      ...STACK,
      pictures: STACK.pictures - 61 * tight,
      words: STACK.words - 12 * tight,
      houseW: house,
      house: STACK.house + right + 24 * tight,
      devices: STACK.devices + right,
      gap: box.h < 300 ? 7 : STACK.gap,
    },
    houseY,
    rows: { ys: rowsAround(box.h / 2, count, pitch), pitch },
    uses,
    useYs: rowsAround(houseY + high / 2 + 10 + (uses.rows * row) / 2, uses.rows, row),
    thick: along(box.h, [
      [156, 18],
      [242, 24],
      [328, 34],
      [450, 38],
    ]),
  };
}

function wide(home: HomeNow, box: Box): Scene {
  const scale = clamp(Math.min(box.w / 832, box.h / 500), 1, 1.3);
  const [w, h] = [box.w / scale, box.h / scale];
  const by = grownBy(w, h);
  const base = grown(wideFrame(w), by);
  const uses = seated(home.uses, Math.floor((h - 20) / 47));
  const count = home.sources.length;
  const most = mix(106, 112, clamp((w - 620) / 212, 0, 1)) * by;
  const pitch = Math.min(most, (h - 16) / Math.max(1, count)) * scale;
  const usePitch =
    Math.min(mix(52, 58, clamp((w - 620) / 212, 0, 1)) * by, (h - 16) / Math.max(1, uses.rows)) *
    scale;
  const thick = along(h, [
    [200, 30],
    [328, 40],
    [450, 40],
    [500, 58],
  ]);
  return {
    tier: "wide",
    textSize: "m",
    scale,
    box,
    home,
    frame: eachLength(base, (value) => value * scale),
    houseY: box.h / 2,
    rows: { ys: rowsAround(box.h / 2, count, pitch), pitch },
    uses,
    useYs: rowsAround(box.h / 2, uses.rows, usePitch),
    thick: Math.min(thick, (base.houseW / HOUSE.ratio) * 0.37) * scale,
  };
}

export function layoutFlow(home: HomeNow, box: Box, tools: EnergyTools): FlowPlan {
  const tier = tierOf(box.w, box.h);
  if (tier === "line") return line(added(home, tools), box, tools);
  if (tier === "small") return drawn(small(added(home, tools), box), tools);
  const rows = sourceRows(home, box, tools);
  return drawn(tier === "stack" ? stack(rows, box) : wide(rows, box), tools);
}
