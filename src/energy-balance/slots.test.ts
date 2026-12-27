import { describe, expect, test } from "bun:test";
import {
  type Bucket,
  createCalendar,
  edges,
  fillSlots,
  firstEdge,
  grouped,
  type Meters,
  totals,
  type WallClock,
} from "./slots";

const HOUR = 3_600_000;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Reads a named zone, so the zone this suite runs in never matters. */
const clockIn = (timeZone: string): WallClock => {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    weekday: "short",
  });
  return (at) => {
    const parts = Object.fromEntries(format.formatToParts(at).map((p) => [p.type, p.value]));
    return {
      year: Number(parts.year),
      month: Number(parts.month),
      day: Number(parts.day),
      hour: Number(parts.hour),
      minute: Number(parts.minute),
      second: Number(parts.second),
      weekday: WEEKDAYS.indexOf(parts.weekday ?? ""),
    };
  };
};
const berlin = clockIn("Europe/Berlin");
const at = (iso: string) => Date.parse(iso);
const hoursOf = (day: readonly number[], time: WallClock) =>
  day.slice(0, -1).map((start) => time(start).hour);

const NOON = at("2026-06-10T14:20:00+02:00");
const TODAY = edges("today", NOON, berlin);
const TEN = at("2026-06-10T10:00:00+02:00");
const one = (change: number, start = TEN): Bucket[] => [{ start, change }];
const slotAt = (meters: Meters, start = TEN, day = TODAY, now = NOON) =>
  fillSlots(meters, day, now).find((slot) => slot.start === start);

describe("what one hour ran on", () => {
  test("solar the home did not use is spare", () => {
    expect(slotAt({ solar: one(3), sold: one(1), charged: one(0.5), bought: [] })).toMatchObject({
      sun: 1.5,
      spare: 1.5,
      cell: 0,
      buy: 0,
    });
  });

  test("an evening runs on the battery and the grid", () => {
    expect(slotAt({ solar: one(0), given: one(1.2), bought: one(0.4) })).toMatchObject({
      sun: 0,
      cell: 1.2,
      buy: 0.4,
      spare: 0,
    });
  });

  test("power bought to charge the battery is not used by the home", () => {
    expect(slotAt({ bought: one(3), charged: one(2.5) })).toMatchObject({ buy: 0.5, spare: 0 });
  });

  test("a battery that sells keeps only what the home took", () => {
    expect(slotAt({ sold: one(1), given: one(1.5), bought: [] })).toMatchObject({ cell: 0.5 });
  });

  test("a meter that was reset counts nothing", () => {
    expect(slotAt({ bought: one(-40) })).toMatchObject({ buy: 0 });
  });

  test("a bucket with no change counts nothing", () => {
    expect(slotAt({ bought: [{ start: TEN, change: null }, { start: TEN }] })).toMatchObject({
      buy: 0,
    });
  });

  test("with no meter for the grid, what solar and battery leave open was bought", () => {
    expect(slotAt({ solar: one(5), home: one(8) })).toMatchObject({ sun: 5, buy: 3 });
  });
});

describe("the hours and days of the home", () => {
  test("a day has 24 hours, the two days the clocks change have 23 and 25", () => {
    const count = (iso: string) => edges("today", at(iso), berlin).length;
    expect(count("2026-06-10T14:20:00+02:00")).toBe(25);
    expect(count("2026-03-29T15:30:00+02:00")).toBe(24);
    expect(count("2026-03-29T01:30:00+01:00")).toBe(24);
    expect(count("2026-10-25T15:30:00+01:00")).toBe(26);
    expect(count("2026-10-25T00:30:00+02:00")).toBe(26);
  });

  test("the day the clocks change, a bucket at 15:00 lands on the 15:00 slot", () => {
    for (const start of [at("2026-03-29T15:00:00+02:00"), at("2026-10-25T15:00:00+01:00")]) {
      const now = start + 5 * HOUR;
      const day = edges("today", now, berlin);
      const filled = fillSlots({ bought: one(2, start) }, day, now).filter((slot) => slot.buy > 0);
      expect(filled.map((slot) => berlin(slot.start).hour)).toEqual([15]);
    }
  });

  test("a zone whose midnight is skipped starts its day at 1:00, one that repeats it at the first", () => {
    const santiago = clockIn("America/Santiago");
    const skipped = edges("today", at("2026-09-06T12:00:00-03:00"), santiago);
    expect(hoursOf(skipped, santiago).slice(0, 2)).toEqual([1, 2]);
    expect(skipped).toHaveLength(24);
    const havana = clockIn("America/Havana");
    const twice = edges("today", at("2026-11-01T12:00:00-05:00"), havana);
    expect(hoursOf(twice, havana).slice(0, 3)).toEqual([0, 0, 1]);
    expect(twice).toHaveLength(26);
  });

  test("a week starts on Monday, a month on its first, at the home's midnight", () => {
    const week = edges("week", at("2026-03-29T15:30:00+02:00"), berlin);
    expect(week).toHaveLength(8);
    expect(week.map((edge) => berlin(edge).weekday)).toEqual([1, 2, 3, 4, 5, 6, 0, 1]);
    expect(week.map((edge) => berlin(edge).hour)).toEqual(Array(8).fill(0));
    const month = edges("month", at("2026-10-31T23:30:00+01:00"), berlin);
    expect(month).toHaveLength(32);
    expect(month.map((edge) => berlin(edge).day)).toEqual([
      ...Array.from({ length: 31 }, (_, i) => i + 1),
      1,
    ]);
    expect(month.map((edge) => berlin(edge).hour)).toEqual(Array(32).fill(0));
  });

  test("a day bucket from the home's midnight lands on its own day", () => {
    const now = at("2026-06-11T14:20:00+02:00");
    const slots = fillSlots(
      { bought: one(7, at("2026-06-10T00:00:00+02:00")) },
      edges("week", now, berlin),
      now,
    );
    expect(slots.map((slot) => slot.buy)).toEqual([0, 0, 7, 0, 0, 0, 0]);
  });

  test("in a zone half an hour off, the first bucket of the day lands on the first slot", () => {
    const kolkata = clockIn("Asia/Kolkata");
    const now = at("2026-06-10T14:20:00+05:30");
    const slots = fillSlots(
      { bought: one(2, at("2026-06-10T00:30:00+05:30")) },
      edges("today", now, kolkata),
      now,
    );
    expect(slots[0]?.buy).toBe(2);
  });

  test("one slot holds now, those after it are to come", () => {
    const places = fillSlots({}, TODAY, NOON).map((slot) => slot.at);
    expect(places).toEqual([...Array(14).fill("past"), "now", ...Array(9).fill("later")]);
  });
});

describe("the hour that is still running", () => {
  const running = at("2026-06-10T14:00:00+02:00");

  test("is left out of the bars and the sums", () => {
    const meters: Meters = { bought: [...one(2), ...one(9, running)] };
    expect(slotAt(meters, running)?.buy).toBe(0);
    expect(totals(meters, "today", NOON).bought).toBe(2);
  });

  test("today's bucket of a week counts", () => {
    const meters: Meters = { bought: one(9, at("2026-06-10T00:00:00+02:00")) };
    const slots = fillSlots(meters, edges("week", NOON, berlin), NOON);
    expect(slots.find((slot) => slot.at === "now")?.buy).toBe(9);
    expect(totals(meters, "week", NOON).bought).toBe(9);
  });
});

describe("totals", () => {
  test("a sunny day", () => {
    const meters: Meters = {
      solar: one(14),
      sold: one(7),
      charged: one(3),
      given: one(2.5),
      bought: one(5),
    };
    const sums = totals(meters, "today", NOON);
    expect(sums).toMatchObject({ made: 14, stored: 2.5, bought: 5, sold: 7, used: 11.5 });
    expect(Math.round((sums.own ?? 0) * 100)).toBe(57);
  });

  test("without a grid meter, what was bought is worked out hour by hour", () => {
    const meters: Meters = { solar: one(5), home: one(8) };
    const sums = totals(meters, "today", NOON);
    expect(sums.bought).toBe(3);
    expect(Math.round((sums.own ?? 0) * 100)).toBe(63);
  });

  test("a bucket whose start is no number counts and draws nothing", () => {
    const meters: Meters = { bought: one(4, Number.NaN) };
    expect(totals(meters, "today", NOON).bought).toBe(4);
    expect(fillSlots(meters, TODAY, NOON).every((slot) => slot.buy === 0)).toBe(true);
  });

  test("no buckets are all zeros, with no share of own power", () => {
    expect(totals({ solar: [], bought: [] }, "today", NOON)).toEqual({
      made: 0,
      stored: 0,
      bought: 0,
      sold: 0,
      used: 0,
      own: undefined,
    });
  });
});

describe("grouped", () => {
  test("adds slots up and keeps the one that holds now", () => {
    const eleven = TEN + HOUR;
    const slots = fillSlots({ bought: [...one(1), ...one(2, eleven)] }, TODAY, NOON);
    const pairs = grouped(slots, 2);
    expect(pairs).toHaveLength(12);
    expect(pairs[5]).toMatchObject({ start: TEN, buy: 3, at: "past" });
    expect(pairs[7]?.at).toBe("now");
    expect(pairs[8]?.at).toBe("later");
  });

  test("a day of 25 hours keeps its last hour", () => {
    const now = at("2026-10-25T23:59:00+01:00");
    const last = at("2026-10-25T22:00:00+01:00");
    const slots = fillSlots({ bought: one(2, last) }, edges("today", now, berlin), now);
    expect(grouped(slots, 3).at(-1)).toMatchObject({ at: "now" });
    expect(grouped(slots, 3).reduce((sum, slot) => sum + slot.buy, 0)).toBe(2);
  });
});

test("the clock is read about once a day of the period, since a sealed widget pays for each reading", () => {
  let reads = 0;
  const counted: WallClock = (moment) => {
    reads += 1;
    return berlin(moment);
  };
  const now = at("2026-07-20T15:00:00+02:00");
  expect(edges("month", now, counted)).toHaveLength(32);
  expect(reads).toBeLessThan(50);
  reads = 0;
  expect(firstEdge("month", now, counted)).toBe(at("2026-07-01T00:00:00+02:00"));
  expect(reads).toBeLessThan(12);
});

describe("the calendar", () => {
  const counting = () => {
    let reads = 0;
    const time: WallClock = (moment) => {
      reads++;
      return berlin(moment);
    };
    return { calendar: createCalendar(time), reads: () => reads };
  };

  test("asks the home's clock once for a period, however often it is read that day", () => {
    const { calendar, reads } = counting();
    const week = calendar("week", NOON);
    const asked = reads();
    expect(calendar("week", NOON + HOUR)).toEqual(week);
    expect(calendar("today", NOON)).toEqual(TODAY);
    expect(reads()).toBe(asked);
  });

  test("turns the page at the home's midnight", () => {
    const { calendar } = counting();
    calendar("month", NOON);
    const later = at("2026-07-01T00:00:00+02:00");
    for (const period of ["today", "week", "month"] as const)
      expect(calendar(period, later)).toEqual(edges(period, later, berlin));
    expect(calendar("today", NOON)).toEqual(TODAY);
  });
});
