import type { HomeFacts, TranslationTools } from "@glasshome/widget-sdk";
import { emsOf } from "../_energy-shared/ems";
import { type EnergyTools, MISSING } from "../_energy-shared/formatting";
import type { Fact } from "./layout";
import type { Period, Slot, Totals } from "./slots";

/** What a face says before its first answer: the room is kept, so nothing moves when one lands. */
const WAITING = "\u00a0";

/** One decimal up to `whole` kWh, none from there. */
function energy(tools: EnergyTools, kWh: number, whole: number): string {
  const digits = kWh < whole - 0.05 ? 1 : 0;
  return tools.formatNumber(kWh, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export interface Said {
  value: string;
  unit?: string;
  lines: string[];
}

export interface Answer {
  value: string;
  unit?: string;
  line: string;
}

/** The answer of a period: the home's own share, or what it used where nothing makes power. */
export function balanceWords(
  tools: EnergyTools,
  period: Period,
  /** Undefined while a meter is missing. */
  totals: Totals | undefined,
  hasSolar: boolean,
  /** No picker names the period, so the line does. */
  compact: boolean,
): Answer {
  const { t } = tools;
  const line = (own: boolean) =>
    compact
      ? t(own ? "line.own-when" : "line.used-when", { when: period })
      : t(own ? "line.own" : "line.used");
  if (!totals) return { value: MISSING, line: line(hasSolar) };
  if (hasSolar && totals.own !== undefined) {
    const share = tools.formatNumber(Math.round(totals.own * 100) / 100, { style: "percent" });
    return { value: share, line: line(true) };
  }
  return { value: energy(tools, totals.used, 100), unit: "kWh", line: line(false) };
}

export type Facts = Record<Fact | "sold", number | undefined>;

export function factWords(
  tools: EnergyTools,
  fact: Fact,
  /** Undefined before the first answer; a fact that is undefined is a meter that is missing. */
  facts: Facts | undefined,
  small: boolean,
): Said {
  const { t } = tools;
  const name = { sun: "fact.solar", cell: "fact.battery", buy: "fact.bought" }[fact];
  const lines = [t(name)];
  if (!facts) return { value: WAITING, lines };
  const { sold } = facts;
  const whole = small ? 10 : 100;
  if (fact === "buy" && !small && (sold === undefined || sold >= 0.05)) {
    const amount = sold === undefined ? MISSING : `${energy(tools, sold, whole)} kWh`;
    lines.push(t("fact.sold", { energy: amount }));
  }
  const value = facts[fact];
  if (value === undefined) return { value: MISSING, lines };
  return { value: energy(tools, value, whole), unit: "kWh", lines };
}

export const waitingWords = (tools: EnergyTools, hasSolar: boolean, compact: boolean): Answer => ({
  value: WAITING,
  line: balanceWords(tools, "today", undefined, hasSolar, compact).line,
});

export interface Mark {
  slot: number;
  text: string;
  now: boolean;
}

const HOURS = [6, 12, 18];
const DAYS = new Set([1, 10, 20]);

/** The labels under the bars, in the home's own time. */
export function marks(
  tools: Pick<TranslationTools, "t" | "formatDate">,
  home: Pick<HomeFacts, "time" | "timeZone">,
  period: Period,
  slots: readonly Slot[],
): Mark[] {
  const { timeZone } = home;
  const now = slots.findIndex((slot) => slot.at === "now");
  const at = ({ start }: Slot, options: Intl.DateTimeFormatOptions) =>
    tools.formatDate(new Date(start), { ...options, timeZone });
  if (period === "week") {
    return slots.map((slot, i) => ({
      slot: i,
      text: at(slot, { weekday: "short" }),
      now: i === now,
    }));
  }
  // The clocks move by an hour at most, so only a neighbour of a named hour can be one.
  const isNamedHour = (slot: Slot, i: number) =>
    HOURS.some((hour) => Math.abs(hour - i) <= 1) && HOURS.includes(home.time(slot.start).hour);
  const named = (slot: Slot, i: number) =>
    period === "today" ? isNamedHour(slot, i) : DAYS.has(i + 1);
  const some = slots.flatMap((slot, i) => {
    if ((now >= 0 && Math.abs(i - now) <= 2) || !named(slot, i)) return [];
    const text = at(slot, period === "today" ? { hour: "numeric" } : { day: "numeric" });
    return { slot: i, text, now: false };
  });
  return now < 0 ? some : [...some, { slot: now, text: tools.t("now"), now: true }];
}

const LABEL = 12;
const LABEL_AIR = 6;
const EDGE = 8;

/** Where each label stands: now stays in the box, and the ones it would touch go. */
export function clear(
  labels: readonly Mark[],
  x: (slot: number) => number,
  w: number,
  scale: number,
): (Mark & { x: number })[] {
  const half = ({ text }: Mark) => (emsOf(text) * LABEL * scale) / 2;
  const within = (mark: Mark) => {
    const edge = EDGE + half(mark);
    return { ...mark, x: Math.min(w - edge, Math.max(edge, x(mark.slot))) };
  };
  const now = labels.find((mark) => mark.now);
  const placed = now && within(now);
  return labels.flatMap((mark) => {
    const at = { ...mark, x: x(mark.slot) };
    if (!placed || mark.slot === placed.slot) return placed ? [placed] : [at];
    const free = Math.abs(at.x - placed.x) >= half(mark) + half(placed) + LABEL_AIR * scale;
    return free ? [at] : [];
  });
}
