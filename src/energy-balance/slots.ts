import { deriveConsumption, selfSufficiency } from "./balance";

export type Period = "today" | "week" | "month";

export interface Bucket {
  start: number;
  change?: number | null;
}

export type Meter = "solar" | "bought" | "sold" | "charged" | "given" | "home";
/** A missing key is a meter not picked. */
export type Meters = Partial<Record<Meter, readonly Bucket[]>>;

export interface Slot {
  start: number;
  sun: number;
  cell: number;
  buy: number;
  spare: number;
  at: "past" | "now" | "later";
}

export interface Totals {
  made: number;
  stored: number;
  bought: number;
  sold: number;
  used: number;
  own: number | undefined;
}

export type WallClock = (at: number) => {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
};
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** The first instant of the home's day that holds `at`. */
function dayStart(at: number, time: WallClock): number {
  const day = time(at).day;
  const past = (moment: number) => {
    const { hour, minute, second } = time(moment);
    return (hour * 60 + minute) * 60_000 + second * 1000 + (moment % 1000);
  };
  let start = at - past(at);
  // The clocks changed between midnight and `at`, or midnight itself was skipped.
  if (time(start).day !== day) start += DAY - past(start);
  while (time(start - 1).day === day) start -= HOUR / 2;
  return start;
}

const DAYS_BACK: Record<Exclude<Period, "today">, (now: ReturnType<WallClock>) => number> = {
  week: ({ weekday }) => (weekday + 6) % 7,
  month: ({ day }) => day - 1,
};

/** The day after the one that starts at `start`, and its date. */
function nextDay(start: number, time: WallClock): { start: number; day: number } {
  const after = time(start + DAY);
  if (after.hour + after.minute + after.second === 0) return { start: start + DAY, day: after.day };
  // A day the clocks changed on: midday of the next one is never in doubt.
  const next = dayStart(start + 1.5 * DAY, time);
  return { start: next, day: time(next).day };
}

/** Where the period starts for the home. */
export function firstEdge(period: Period, now: number, time: WallClock): number {
  const today = dayStart(now, time);
  if (period === "today") return today;
  const back = DAYS_BACK[period](time(now));
  // Midday, so an hour gained or lost on the way never lands on another day.
  return back === 0 ? today : dayStart(today + DAY / 2 - back * DAY, time);
}

/** Where each hour or day of the period starts for the home, and where the last one ends. */
export function edges(period: Period, now: number, time: WallClock): number[] {
  const first = firstEdge(period, now, time);
  if (period === "today") {
    const end = nextDay(first, time).start;
    const hours = Math.ceil((end - first) / HOUR);
    return [...Array.from({ length: hours }, (_, i) => first + i * HOUR), end];
  }
  const starts = [first];
  let next = nextDay(first, time);
  while (period === "week" ? starts.length < 7 : next.day !== 1) {
    starts.push(next.start);
    next = nextDay(next.start, time);
  }
  return [...starts, next.start];
}

/** `edges`, worked out once per period and day: a sealed widget pays for each reading of the clock. */
export function createCalendar(time: WallClock): (period: Period, now: number) => number[] {
  const held = new Map<Period, number[]>();
  return (period, now) => {
    const day = held.get("today");
    if (!day || now < (day[0] ?? 0) || now >= (day.at(-1) ?? 0)) {
      held.clear();
      held.set("today", edges("today", now, time));
    }
    const known = held.get(period) ?? edges(period, now, time);
    held.set(period, known);
    return known;
  };
}

const amount = (bucket: Bucket) => {
  const change = bucket.change ?? 0;
  return Number.isFinite(change) ? Math.max(0, change) : 0;
};

const METERS = ["solar", "bought", "sold", "charged", "given", "home"] as const;
type Amounts = Record<Meter, number>;
const nothing = (): Amounts => ({
  solar: 0,
  bought: 0,
  sold: 0,
  charged: 0,
  given: 0,
  home: 0,
});

/** What the home ran on, from what its meters counted. */
function split(m: Amounts, meters: Meters): Pick<Slot, "sun" | "cell" | "buy" | "spare"> {
  const spare = Math.min(m.solar, m.sold + m.charged);
  const sun = m.solar - spare;
  const cell = Math.max(0, m.given - Math.max(0, m.sold - m.solar));
  const stored = Math.max(0, m.charged - Math.max(0, m.solar - m.sold));
  const buy =
    !meters.bought && meters.home
      ? Math.max(0, m.home - sun - cell)
      : m.bought - Math.min(m.bought, stored);
  return { sun, cell, buy, spare };
}

/** Adds each meter's buckets up by the key `of` gives them; one without a key is dropped. */
function added(meters: Meters, of: (bucket: Bucket) => number | undefined): Map<number, Amounts> {
  const sums = new Map<number, Amounts>();
  for (const meter of METERS) {
    for (const bucket of meters[meter] ?? []) {
      const key = of(bucket);
      if (key === undefined) continue;
      const sum = sums.get(key) ?? nothing();
      sum[meter] += amount(bucket);
      sums.set(key, sum);
    }
  }
  return sums;
}

// Home Assistant closes an hour before it sends one; the demo sends the running hour in full.
const running = (bucket: Bucket, now: number) => bucket.start + HOUR > now;

export function fillSlots(meters: Meters, edges: readonly number[], now: number): Slot[] {
  const starts = edges.slice(0, -1);
  const end = edges.at(-1) ?? 0;
  const hourly = (edges[1] ?? 0) - (edges[0] ?? 0) <= HOUR;
  const sums = added(meters, (bucket) => {
    if (!(bucket.start < end) || (hourly && running(bucket, now))) return undefined;
    const slot = starts.findLastIndex((start) => start <= bucket.start);
    return slot < 0 ? undefined : slot;
  });
  return starts.map((start, i) => ({
    start,
    ...split(sums.get(i) ?? nothing(), meters),
    at: now < start ? "later" : now < (edges[i + 1] ?? end) ? "now" : "past",
  }));
}

export function grouped(slots: readonly Slot[], by: number): Slot[] {
  const sum = (part: readonly Slot[], key: "sun" | "cell" | "buy" | "spare") =>
    part.reduce((all, slot) => all + slot[key], 0);
  return slots.flatMap((first, i) => {
    if (i % by !== 0) return [];
    const part = slots.slice(i, i + by);
    return {
      start: first.start,
      sun: sum(part, "sun"),
      cell: sum(part, "cell"),
      buy: sum(part, "buy"),
      spare: sum(part, "spare"),
      at: part.some((slot) => slot.at === "now") ? "now" : first.at,
    };
  });
}

/** The period in kWh, from every bucket the home answered. */
export function totals(meters: Meters, period: Period, now: number): Totals {
  const sums = [
    ...added(meters, (bucket) =>
      period === "today" && running(bucket, now) ? undefined : bucket.start,
    ).values(),
  ];
  const all = (meter: Meter) => sums.reduce((sum, amounts) => sum + amounts[meter], 0);
  const bought = meters.bought
    ? all("bought")
    : sums.reduce((sum, amounts) => sum + split(amounts, meters).buy, 0);
  const used = deriveConsumption({
    producedKWh: all("solar"),
    gridImportKWh: bought,
    gridExportKWh: all("sold"),
    batteryChargeKWh: all("charged"),
    batteryDischargeKWh: all("given"),
    homeKWh: meters.home ? all("home") : null,
  });
  return {
    made: all("solar"),
    stored: all("given"),
    bought,
    sold: all("sold"),
    used,
    own: used > 0 ? selfSufficiency(used, bought) : undefined,
  };
}
