import { setState } from "@glasshome/sync-layer/guest";
import { installDataSource } from "@glasshome/sync-layer/host";
import { useFakeTime } from "@glasshome/ui/testing";
import { readDefinition, WidgetLanguage } from "@glasshome/widget-sdk/testing";
import { fireEvent, render } from "@solidjs/testing-library";
import { type Component, flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useDay } from "../../src/energy-balance/day";
import { BalanceFace } from "../../src/energy-balance/face";
import balance from "../../src/energy-balance/index";
import { language } from "../catalog";

const en = language("energy-balance", "en");
const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 5, 10, 14, 20);
let clock = NOW;
function setClock(at: number) {
  clock = at;
  vi.setSystemTime(at);
}

const NOBODY = {
  solarEnergyEntity: [],
  gridImportEnergyEntity: [],
  gridExportEnergyEntity: [],
  batteryChargeEnergyEntity: [],
  batteryDischargeEnergyEntity: [],
  homeEnergyEntity: [],
} as Record<
  | "solarEnergyEntity"
  | "gridImportEnergyEntity"
  | "gridExportEnergyEntity"
  | "batteryChargeEnergyEntity"
  | "batteryDischargeEnergyEntity"
  | "homeEnergyEntity",
  string[]
>;
const SUNNY = {
  ...NOBODY,
  solarEnergyEntity: ["sensor.solar"],
  gridImportEnergyEntity: ["sensor.bought"],
  gridExportEnergyEntity: ["sensor.sold"],
  batteryChargeEnergyEntity: ["sensor.charged"],
  batteryDischargeEnergyEntity: ["sensor.given"],
};
const KWH: Record<string, number> = {
  "sensor.solar": 14,
  "sensor.sold": 7,
  "sensor.charged": 3,
  "sensor.given": 2.5,
  "sensor.bought": 5,
};

const UNITS = { "sensor.solar": "Wh", "sensor.bought": "MWh", "sensor.given": "kWh" };

interface Ask {
  id: string;
  period: string;
  answer(change?: number): void;
  empty(): void;
  fail(): void;
}
let asks: Ask[] = [];
let removeSource = () => {};

beforeEach(() => {
  asks = [];
  useFakeTime();
  setClock(NOW);
  removeSource = installDataSource({
    statistics: (ids: string[], options: { period: string }) =>
      new Promise((resolve, reject) => {
        const id = ids[0] ?? "";
        const start = clock - 2 * HOUR;
        asks.push({
          id,
          period: options.period,
          answer: (change = KWH[id] ?? 0) =>
            resolve({ [id]: [{ start, end: start + HOUR, change }] }),
          empty: () => resolve({ [id]: [] }),
          fail: () => reject(new Error("down")),
        });
      }),
  } as never);
});
afterEach(() => {
  removeSource();
  setState((home) => {
    for (const id of Object.keys(UNITS)) delete home.entities[id];
  });
  flush();
});

const settle = () => vi.advanceTimersByTimeAsync(0);

function face(config = SUNNY, box = { w: 408, h: 328 }) {
  const Mounted = () => {
    const day = useDay(() => config);
    return (
      <div
        data-testid="widget"
        onClick={(event) => event.target === event.currentTarget && day.next()}
      >
        <BalanceFace day={day} box={box} />
      </div>
    );
  };
  return render(() => (
    <WidgetLanguage {...en}>
      <Mounted />
    </WidgetLanguage>
  ));
}
type View = ReturnType<typeof face>;

/** The words of each block, as they are read out. */
const said = (view: View) =>
  [...view.container.querySelectorAll(".en-t")].map((block) =>
    [...block.children].map((part) => part.textContent).join(" "),
  );
const files = (view: View) =>
  [...view.container.querySelectorAll("img")].map((img) => img.getAttribute("src") ?? "");

async function answerAll(but: Record<string, "fail" | "empty"> = {}) {
  await settle();
  for (const ask of asks.splice(0)) {
    const other = but[ask.id];
    if (other) ask[other]();
    else ask.answer();
  }
  await settle();
}

describe("the energy balance's face", () => {
  test("a sunny day: own share, then what the panels made, the battery gave and was bought", async () => {
    const view = face();
    await answerAll();
    expect(said(view)).toEqual([
      "57% Own power",
      "14 kWh Solar",
      "2.5 kWh Battery",
      "5.0 kWh Bought",
    ]);
  });

  test("a meter that counts in Wh or MWh reads the same as one in kWh", async () => {
    setState((home) => {
      for (const [id, unit] of Object.entries(UNITS)) {
        home.entities[id] = {
          entity_id: id,
          state: "1",
          attributes: { unit_of_measurement: unit },
          last_changed: "2026-06-10T14:00:00Z",
          last_updated: "2026-06-10T14:00:00Z",
          context: { id: "c", parent_id: null, user_id: null },
        };
      }
    });
    flush();
    const view = face();
    await settle();
    const counted: Record<string, number> = { "sensor.solar": 14_000, "sensor.bought": 0.005 };
    for (const ask of asks.splice(0)) ask.answer(counted[ask.id]);
    await settle();
    expect(said(view)).toEqual([
      "57% Own power",
      "14 kWh Solar",
      "2.5 kWh Battery",
      "5.0 kWh Bought",
    ]);
  });

  test("each source's key has the colour its bars have", async () => {
    const view = face();
    await answerAll();
    const key = (name: string) =>
      [...view.container.querySelectorAll(".en-t")]
        .find((block) => block.textContent?.includes(name))
        ?.querySelector<HTMLElement>(".en-key")?.style.background;
    expect(key("Own power")).toBeUndefined();
    const swatch = document.createElement("i");
    const bars = [...view.container.querySelectorAll("linearGradient")].map((fill) => {
      swatch.style.background = fill.querySelector("stop")?.getAttribute("stop-color") ?? "";
      return swatch.style.background;
    });
    const keys = ["Solar", "Battery", "Bought"].map(key);
    expect(new Set(keys).size).toBe(3);
    for (const colour of keys) expect(bars).toContain(colour);
  });

  test("asks for the hours of today, from the home's midnight", async () => {
    face();
    await settle();
    expect(asks.map((ask) => ask.period)).toEqual(Array(5).fill("hour"));
  });

  test("names the hours under the bars, but none beside now", async () => {
    const view = face();
    await answerAll();
    const names = [...view.container.querySelectorAll(".day-mark")].map((mark) => mark.textContent);
    expect(names).toEqual(["6 AM", "6 PM", "Now"]);
  });

  test("with room, what was sold stands under what was bought", async () => {
    const view = face(SUNNY, { w: 832, h: 500 });
    await answerAll();
    expect(said(view)).toContain("5.0 kWh Bought Sold 7.0 kWh");
    expect(said(view)).toContain("14.0 kWh Solar");
  });

  test("a home that only buys reads what it used, with no panels", async () => {
    const view = face({ ...NOBODY, gridImportEnergyEntity: ["sensor.bought"] });
    await answerAll();
    expect(said(view)).toEqual(["5.0 kWh Used"]);
    expect(files(view)).toHaveLength(1);
  });

  test("before the first hour closes there is nothing used, and no share of nothing", async () => {
    setClock(Date.UTC(2026, 5, 10, 0, 20));
    const view = face();
    await answerAll(Object.fromEntries(Object.keys(KWH).map((id) => [id, "empty"])));
    expect(said(view)[0]).toBe("0.0 kWh Used");
    expect(view.container.textContent).not.toMatch(/NaN|%/);
  });

  test("meters that all stay silent past the first hours are a ?, never a day of 0", async () => {
    const view = face();
    await answerAll(Object.fromEntries(Object.keys(KWH).map((id) => [id, "empty"])));
    expect(said(view)).toEqual(["? Own power", "? Solar", "? Battery", "? Bought"]);
  });

  test("a meter that fails is a ? in its fact and in the big number, the others stay", async () => {
    const view = face();
    await answerAll({ "sensor.given": "fail" });
    expect(said(view)).toEqual(["? Own power", "14 kWh Solar", "? Battery", "5.0 kWh Bought"]);
    const drawn = [...view.container.querySelectorAll(".day-bars path")];
    const bars = drawn.flatMap((path) => path.getAttribute("d")?.match(/M/g) ?? []);
    expect(bars.length).toBeGreaterThan(24);
    expect(drawn.length).toBeLessThan(9);
  });

  test("a meter with no bucket beside meters that have some is a ?", async () => {
    const view = face();
    await answerAll({ "sensor.bought": "empty" });
    expect(said(view)).toEqual(["? Own power", "14 kWh Solar", "2.5 kWh Battery", "? Bought"]);
  });

  test("before the sun is up, panels that reported nothing made nothing", async () => {
    setClock(Date.UTC(2026, 5, 10, 5, 20));
    const view = face();
    await settle();
    for (const ask of asks.splice(0)) {
      if (ask.id === "sensor.solar") ask.empty();
      else ask.answer(ask.id === "sensor.bought" ? 2 : 0);
    }
    await settle();
    expect(said(view).slice(0, 2)).toEqual(["0% Own power", "0.0 kWh Solar"]);
  });

  test("a meter that answered today and fails for the week is a ? in the week", async () => {
    const view = face();
    await answerAll();
    fireEvent.click(view.getByRole("radio", { name: "Week" }));
    await answerAll({ "sensor.solar": "fail" });
    expect(said(view).slice(0, 2)).toEqual(["? Own power", "? Solar"]);
  });

  test("a refresh that fails keeps the numbers", async () => {
    const view = face();
    await answerAll();
    const before = said(view);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(asks).toHaveLength(5);
    await answerAll({ "sensor.solar": "fail", "sensor.bought": "fail" });
    expect(said(view)).toEqual(before);
  });

  test("Week keeps today's words until the last of the five answers lands", async () => {
    const view = face();
    await answerAll();
    const today = view.container.textContent;
    fireEvent.click(view.getByRole("radio", { name: "Week" }));
    await settle();
    expect(asks.map((ask) => ask.period)).toEqual(Array(5).fill("day"));
    for (const ask of asks.splice(0)) {
      expect(view.container.textContent).toBe(today);
      ask.answer(10);
      await settle();
    }
    expect(said(view)).toContain("10 kWh Solar");
    expect(view.container.textContent).toContain("Mon");
  });

  test("a small widget names its period, and a tap goes to the next one", async () => {
    const view = face(SUNNY, { w: 196, h: 156 });
    await answerAll();
    expect(said(view)).toEqual(["57% Own power today"]);
    fireEvent.click(view.getByTestId("widget"));
    await answerAll();
    expect(said(view)).toEqual(["57% Own power · week"]);
  });
});

describe("a balance with no meter", () => {
  test("a stored widget that only had a power sensor asks to be set up", () => {
    const def = readDefinition(balance as never);
    const config = def.migrate?.[3]?.({ ...NOBODY, homePowerEntity: ["sensor.home"] });
    const Balance = def.component as Component<{ config: unknown }>;
    const view = render(() => (
      <WidgetLanguage {...en}>
        <Balance config={config} />
      </WidgetLanguage>
    ));
    expect(view.getByText("Set up your energy sensors")).toBeTruthy();
  });
});
