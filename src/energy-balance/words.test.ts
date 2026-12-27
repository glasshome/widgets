import { expect, test } from "bun:test";
import type { Slot } from "./slots";
import { clear, marks } from "./words";

test("the hours under a day ask the home's clock only around 6, 12 and 18", () => {
  let reads = 0;
  const home = {
    timeZone: "UTC",
    time: (at: number) => {
      reads++;
      const hour = new Date(at).getUTCHours();
      return { year: 1970, month: 1, day: 1, hour, minute: 0, second: 0, weekday: 4 };
    },
  };
  const tools = {
    t: (key: string) => key,
    formatDate: (date: Date) => String(date.getUTCHours()),
  };
  const slots = Array.from({ length: 24 }, (_, i) => ({
    start: i * 3_600_000,
    at: i < 14 ? "past" : i === 14 ? "now" : "later",
  })) as Slot[];
  const drawn = marks(tools as never, home as never, "today", slots);
  expect(drawn.map(({ text }) => text)).toEqual(["6", "18", "now"]);
  expect(reads).toBeLessThanOrEqual(9);
});

test("a label under the bars gives way to the one for now, which stays in the box", () => {
  const marksOf = (now: number, text: string) => [
    { slot: 6, text: "06 Uhr", now: false },
    { slot: 18, text: "18 Uhr", now: false },
    { slot: now, text, now: true },
  ];
  const x = (slot: number) => 18 + (slot + 0.5) * 11;
  const drawn = (now: number, text: string) => clear(marksOf(now, text), x, 302, 1);
  expect(drawn(12, "Now").map(({ text }) => text)).toEqual(["06 Uhr", "18 Uhr", "Now"]);
  expect(drawn(9, "Maintenant").map(({ text }) => text)).toEqual(["18 Uhr", "Maintenant"]);
  const [first, last] = [drawn(0, "Maintenant").at(-1), drawn(23, "Maintenant").at(-1)];
  expect(first?.x).toBeGreaterThan(8 + 30);
  expect(last?.x).toBeLessThan(302 - 8 - 30);
  expect(drawn(12, "Now").at(-1)?.x).toBe(x(12));
});
