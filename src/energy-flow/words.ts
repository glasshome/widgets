import { type EnergyTools, formatPower, MISSING } from "../_energy-shared/formatting";
import type { HomeNow, Source, Use } from "./home";
import type { Tier } from "./layout";

/** A number, its unit where it has one, and what stands under it. */
export interface Said {
  value: string;
  unit?: string;
  lines: string[];
}

/** Where a source is read: the drawing it is in, and what the caption may take. */
export interface Place {
  tier: Tier;
  /** How much of the grid's power is clean (%), where a row has a line for it. */
  clean?: number;
  /** In px, before the type grows. */
  room: number;
}

const NAMED_BATTERY = 136;
/** Under this a column holds a name and no sentence. */
const SENTENCE = 98;
const HOW_CLEAN = 72;

function power(watts: number, tools: EnergyTools, lines: string[]): Said {
  const text = formatPower(watts, tools);
  const cut = text.lastIndexOf(" ");
  return { value: text.slice(0, cut), unit: text.slice(cut + 1), lines };
}

export const percent = (level: number, tools: EnergyTools): string =>
  tools.formatNumber(Math.round(level) / 100, { style: "percent" });

/** How clean the bought power is, where a row has room to say it. */
export const cleanLine = ({ t }: EnergyTools, { tier, clean, room }: Place): string[] =>
  clean === undefined || tier === "small" || room < HOW_CLEAN
    ? []
    : [t("words.clean", { percent: clean })];

function gridWords(tools: EnergyTools, grid: Source, place: Place): Said {
  const { t } = tools;
  if (grid.inW <= 0) {
    return power(grid.outW, tools, [grid.outW > 0 ? t("words.selling") : grid.name]);
  }
  const lines = [t("words.buying"), ...cleanLine(tools, place)];
  if (grid.outW > 0) {
    lines.push(t("words.selling-power", { power: formatPower(grid.outW, tools) }));
  }
  return power(grid.inW, tools, lines);
}

type Way = "giving" | "taking" | "idle";
/** What a battery does, in a word and with its watts. */
const BATTERY_WORDS = {
  giving: ["words.giving", "words.power-out"],
  taking: ["node.charging", "words.power-in"],
  idle: [undefined, undefined],
} as const satisfies Record<Way, readonly [string | undefined, string | undefined]>;

function wayOf({ inW, outW }: Source): Way {
  if (inW > 0) return "giving";
  return outW > 0 ? "taking" : "idle";
}

function batteryWords(tools: EnergyTools, cell: Source, { tier, room }: Place): Said {
  const { t } = tools;
  const small = tier === "small" || room < SENTENCE;
  const watts = cell.inW || cell.outW;
  const way = wayOf(cell);
  const [word, sentence] = BATTERY_WORDS[way];
  if (cell.level === undefined) return power(watts, tools, [word ? t(word) : cell.name]);
  if (small && way === "giving") return power(watts, tools, [cell.name]);
  const level = percent(cell.level, tools);
  if (small) return { value: level, lines: [word ? t(word) : cell.name] };
  if (!sentence) return { value: level, lines: [cell.name] };
  const reading = t(sentence, { power: formatPower(watts, tools) });
  const named = tier === "wide" && room >= NAMED_BATTERY;
  return {
    value: level,
    lines: [named ? t("words.named", { name: cell.name, reading }) : reading],
  };
}

export function sourceWords(tools: EnergyTools, source: Source, place: Place): Said {
  const { t } = tools;
  const small = place.tier === "small" || place.room < SENTENCE;
  if (source.missing) {
    const line = small ? source.name : t("words.no-reading", { name: source.name });
    return { value: MISSING, lines: [line] };
  }
  switch (source.part) {
    case "grid":
      return gridWords(tools, source, place);
    case "cell":
      return batteryWords(tools, source, place);
    case "sun":
      return power(source.inW, tools, [source.resting && !small ? t("node.resting") : source.name]);
    case "other": {
      if (source.level !== undefined) return batteryWords(tools, source, place);
      const out = source.inW <= 0 && source.outW > 0;
      return power(out ? source.outW : source.inW, tools, [out ? t("words.out") : source.name]);
    }
  }
}

/** The one thing a flat widget says beside the home's number. */
export function lineWords(tools: EnergyTools, home: HomeNow): string {
  const { t } = tools;
  const grid = home.sources.find((source) => source.part === "grid");
  if (grid?.missing) return t("words.short", { name: grid.name, reading: MISSING });
  const net = grid ? grid.inW - grid.outW : 0;
  if (net !== 0) {
    const key = net > 0 ? "words.buying-power" : "words.selling-power";
    return t(key, { power: formatPower(Math.abs(net), tools) });
  }
  const cell = home.sources.find((source) => source.part === "cell");
  if (cell?.level !== undefined) {
    return t("words.short", { name: cell.name, reading: percent(cell.level, tools) });
  }
  if (!grid) return "";
  return t("words.short", { name: grid.name, reading: formatPower(0, tools) });
}

export function deviceWords(tools: EnergyTools, use: Use): Said {
  const name =
    use.level === undefined
      ? use.name
      : tools.t("words.named", { name: use.name, reading: percent(use.level, tools) });
  return use.missing ? { value: MISSING, lines: [name] } : power(use.watts, tools, [name]);
}

export const moreWords = (tools: EnergyTools, more: { ids: string[]; watts: number }): Said =>
  power(more.watts, tools, [tools.t("words.more", { count: more.ids.length })]);

export function homeWords(tools: EnergyTools, home: HomeNow): Said {
  const lines = [tools.t("node.home")];
  return home.watts === undefined ? { value: MISSING, lines } : power(home.watts, tools, lines);
}
