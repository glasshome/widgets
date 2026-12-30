import { useEntities, useHistory, useHome } from "@glasshome/widget-sdk";
import { type Accessor, createMemo, createSignal, onSettled } from "solid-js";
import { inKwh } from "../_energy-shared/kwh";
import {
  type Bucket,
  fillSlots,
  createCalendar,
  type Meter,
  type Meters,
  type Period,
} from "./slots";

export const PERIODS = ["today", "week", "month"] as const satisfies readonly Period[];

const REFRESH_MS = 5 * 60_000;
/** The first hour closes, and Home Assistant takes a few minutes to add it up. */
const FIRST_HOURS = 2 * 3_600_000;
const HALF_DAY = 12 * 3_600_000;
/** The share of the day after sunrise in which panels may not have reported yet. */
const EARLY = 0.2;

const SETTING = {
  solar: "solarEnergyEntity",
  bought: "gridImportEnergyEntity",
  sold: "gridExportEnergyEntity",
  charged: "batteryChargeEnergyEntity",
  given: "batteryDischargeEnergyEntity",
  home: "homeEnergyEntity",
} as const satisfies Record<Meter, string>;

type MeterConfig = Record<(typeof SETTING)[Meter], readonly string[]>;

/** What one meter last answered, and what it was asked. */
interface Held {
  asked: string;
  buckets: readonly Bucket[];
}

/** One period, as every meter answered it. */
export interface Day {
  period: Period;
  now: number;
  edges: readonly number[];
  meters: Meters;
  missing: ReadonlySet<Meter>;
  /** Every meter has answered at least once. */
  ready: boolean;
}

interface Answer {
  meter: Meter;
  id: string;
  failed: boolean;
  buckets: readonly Bucket[];
}

interface Settled extends Day {
  held: Partial<Record<Meter, Held>>;
}

type Asked = Pick<Day, "period" | "now" | "edges">;

/** Home Assistant counts a meter's history in the unit the meter shows. */
const counted = (buckets: readonly Bucket[], unit: string | null | undefined): readonly Bucket[] =>
  buckets.map(({ start, change }) => ({ start, change: inKwh(change ?? 0, unit) }));

type Units = ReadonlyMap<string, string | null>;
/** A meter that only counted on wakes nobody. */
const sameUnits = (before: Units, after: Units) =>
  before.size === after.size && [...after].every(([id, unit]) => before.get(id) === unit);

const unanswered = (answers: readonly Answer[], at: Asked): Settled => ({
  ...at,
  meters: Object.fromEntries(answers.map(({ meter }) => [meter, []])),
  missing: new Set(),
  held: {},
  ready: false,
});

function settle(
  prev: Settled | undefined,
  answers: readonly Answer[],
  at: Asked,
  sunIsYoung: () => boolean,
): Settled {
  const from = at.edges[0] ?? 0;
  const held: Settled["held"] = {};
  for (const { meter, id, failed, buckets } of answers) {
    const asked = `${id} ${at.period} ${from}`;
    const last = prev?.held[meter];
    // After a failure the hook still holds the last values, whichever period they were for.
    if (failed) {
      if (last?.asked === asked) held[meter] = last;
    } else held[meter] = { asked, buckets: buckets.filter((bucket) => bucket.start >= from) };
  }
  const expected =
    at.now - from > FIRST_HOURS || Object.values(held).some((one) => one.buckets.length > 0);
  // An inverter that is off at night has nothing to send until the sun is up.
  const mayBeEmpty = (meter: Meter) =>
    meter === "solar" && at.now - from < HALF_DAY && sunIsYoung();
  const missing = new Set(
    answers
      .map(({ meter }) => meter)
      .filter((meter) => {
        const one = held[meter];
        return !one || (expected && one.buckets.length === 0 && !mayBeEmpty(meter));
      }),
  );
  const meters = Object.fromEntries(
    answers.map(({ meter }) => [meter, held[meter]?.buckets ?? []]),
  ) as Meters;
  return { ...at, meters, missing, held, ready: true };
}

export interface DayView {
  /** The period picked, which may still be on its way. */
  period: Accessor<Period>;
  pick: (period: Period) => void;
  next: () => void;
  /** The period drawn: it, its numbers and its bars change together. */
  shown: Accessor<Day>;
}

/** Asks every meter for the period picked, and hands it over once all of them have answered. */
export function useDay(config: () => MeterConfig): DayView {
  const home = useHome();
  const [period, setPeriod] = createSignal<Period>("today");
  const next = () => {
    setPeriod((at) => PERIODS[(PERIODS.indexOf(at) + 1) % PERIODS.length] ?? "today");
  };
  const zone = createMemo(() => home().timeZone);
  const calendar = createMemo(() => {
    zone();
    return createCalendar((at) => home().time(at));
  });
  // A plain function, so each refresh counts the window from the current midnight.
  const window = () => ({
    startTime: new Date(calendar()(period(), Date.now())[0] ?? 0),
    every: period() === "today" ? ("hour" as const) : ("day" as const),
  });
  const asks = (Object.keys(SETTING) as Meter[]).map((meter) => {
    const id = () => config()[SETTING[meter]][0] ?? "";
    return { meter, id, values: useHistory(() => id() || undefined, window) };
  });
  const picked = () => asks.filter(({ id }) => id() !== "");
  const metersNow = useEntities(() => picked().map(({ id }) => id()));
  const units = createMemo(
    () => new Map(metersNow().map(({ id, unitOfMeasurement }) => [id, unitOfMeasurement])),
    { equals: sameUnits },
  );
  const asking = () => asks.some(({ values }) => values.loading);

  onSettled(() => {
    const timer = setInterval(() => {
      for (const { values } of asks) values.refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  });

  const sunIsYoung = () => {
    const { phase, progress } = home().daylight;
    return phase !== "day" || (progress ?? 1) < EARLY;
  };
  const shown = createMemo<Settled>((prev) => {
    const waiting = asking();
    if (waiting && prev) return prev;
    const now = Date.now();
    const at = { period: period(), now, edges: calendar()(period(), now) };
    const answers = picked().map(({ meter, id, values }) => ({
      meter,
      id: id(),
      failed: values.error !== null,
      buckets: counted(values.latest ?? [], units().get(id())),
    }));
    return waiting ? unanswered(answers, at) : settle(prev, answers, at, sunIsYoung);
  });

  return {
    period,
    pick: (to) => void setPeriod(to),
    next,
    shown,
  };
}

export const slotsOf = (day: Day) => fillSlots(day.meters, day.edges, day.now);
