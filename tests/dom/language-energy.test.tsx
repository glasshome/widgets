import { render } from "@solidjs/testing-library";
import type { EntityView } from "@glasshome/widget-sdk";
import { WidgetLanguage } from "@glasshome/widget-sdk/testing";
import { languageTools } from "@glasshome/widget-sdk/testing/tools";
import { describe, expect, test } from "vitest";
import { batteryPercent } from "../../src/batteries/utils";
import { BatteriesSheet } from "../../src/batteries/sheet";
import { deriveVerdict } from "../../src/electricity-grid/verdict";
import {
  cleanFact,
  co2Fact,
  priceFact,
  verdictTexts,
  whyLine,
} from "../../src/electricity-grid/words";
import { balanceWords, factWords } from "../../src/energy-balance/words";
import { computeCost } from "../../src/energy-flow/cost";
import { resolveFlow } from "../../src/energy-flow/graph-adapter";
import { EnergyFlowSheet } from "../../src/energy-flow/sheet";
import { language } from "../catalog";

const tools = (dir: string, tag: "en" | "fr" | "de") => languageTools(language(dir, tag));

const unnamedSolar = (dir: string, tag: "en" | "fr") =>
  resolveFlow(
    [{ kind: "input", type: "solar", entities: ["sensor.solar"], label: "", icon: "", level: [] }],
    (id) => (id === "sensor.solar" ? 0 : null),
    true,
    tools(dir, tag),
  );

describe("energy-flow", () => {
  test("energy-flow labels an unnamed solar node in French", () => {
    const [solar] = unnamedSolar("energy-flow", "fr").nodes;
    expect(solar?.label).toBe(tools("energy-flow", "fr").t("node.solar"));
  });

  test("energy-flow labels an unnamed solar node in English", () => {
    expect(unnamedSolar("energy-flow", "en").nodes[0]?.label).toBe("Solar");
  });

  test("energy-flow's sheet words what the grid costs and the sun saves in German", () => {
    const de = tools("energy-flow", "de");
    const saving = computeCost({ solarW: 3000 }, { currency: "€", rate: 0.3 });
    const earning = computeCost({ gridExportW: 2000 }, { currency: "€", rate: 0.3 });
    expect(saving?.solarSavingPerHour).toBeGreaterThan(0);
    expect(earning?.gridPerHour).toBeLessThan(0);
    const flow = resolveFlow(
      [
        {
          kind: "input",
          type: "solar",
          entities: ["sensor.solar"],
          label: "Solar",
          icon: "",
          level: [],
        },
        {
          kind: "bidirectional",
          type: "grid",
          positive: ["sensor.in"],
          negative: ["sensor.out"],
          signed: [],
          signedOutbound: false,
          priced: true,
          label: "Grid",
          icon: "",
          level: [],
        },
      ],
      (id) => ({ "sensor.solar": 3000, "sensor.in": 0, "sensor.out": 2000 })[id] ?? null,
      false,
      de,
    );
    const view = render(() => (
      <WidgetLanguage {...language("energy-flow", "de")}>
        <EnergyFlowSheet flow={flow} tariff={{ currency: "€", rate: 0.3 }} />
      </WidgetLanguage>
    ));
    const perHour = (n: number) => {
      const digits = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
      const amount = de.t("money", { currency: "€", amount: de.formatNumber(n, digits) });
      return de.t("cost.per-hour", { amount }).replace(/\s/g, " ");
    };
    expect(view.getByText(de.t("sheet.earning"))).toBeTruthy();
    expect(view.getByText(perHour(0.6))).toBeTruthy();
    expect(view.getByText(de.t("sheet.saving"))).toBeTruthy();
    expect(view.getByText(perHour(0.3))).toBeTruthy();
  });

  test("energy-flow sheet reads German", () => {
    const de = language("energy-flow", "de");
    const flow = resolveFlow(
      [
        {
          kind: "input",
          type: "solar",
          entities: ["sensor.solar"],
          label: "Solar",
          icon: "",
          level: [],
        },
        {
          kind: "output",
          type: "home",
          entities: [],
          remainder: true,
          label: "Home",
          icon: "",
          level: [],
        },
      ],
      (id) => (id === "sensor.solar" ? 0 : null),
      true,
      languageTools(de),
    );
    const view = render(() => (
      <WidgetLanguage {...de}>
        <EnergyFlowSheet flow={flow} tariff={{}} />
      </WidgetLanguage>
    ));
    const t = languageTools(de).t;
    expect(view.getByText(t("sheet.sources"))).toBeTruthy();
    expect(view.getByText(t("sheet.using-power"))).toBeTruthy();
    expect(view.getByText(t("node.resting"))).toBeTruthy();
  });
});

test("energy-flow's sheet says an inverter offline at night is resting, as its face does", () => {
  const en = language("energy-flow", "en");
  const flow = resolveFlow(
    [
      {
        kind: "input",
        type: "solar",
        entities: ["sensor.solar"],
        label: "Solar",
        icon: "",
        level: [],
      },
      {
        kind: "output",
        type: "home",
        entities: [],
        remainder: true,
        label: "Home",
        icon: "",
        level: [],
      },
    ],
    () => null,
    true,
    languageTools(en),
  );
  const view = render(() => (
    <WidgetLanguage {...en}>
      <EnergyFlowSheet flow={flow} tariff={{}} />
    </WidgetLanguage>
  ));
  expect(view.getByText("Back at sunrise")).toBeTruthy();
  expect(view.queryByText("Unavailable")).toBeNull();
});

describe("energy-balance", () => {
  const sums = { made: 14, stored: 2.5, bought: 5, sold: 7, used: 11.5, own: 6.5 / 11.5 };

  test("energy-balance names its period in German from the select message", () => {
    const de = tools("energy-balance", "de");
    expect(balanceWords(de, "week", sums, true, true)).toEqual({
      value: de.formatNumber(0.57, { style: "percent" }),
      line: de.t("line.own-when", { when: "week" }),
    });
    expect(balanceWords(de, "week", sums, true, false).line).toBe(de.t("line.own"));
  });

  test("energy-balance writes kWh with a German decimal comma", () => {
    const de = tools("energy-balance", "de");
    expect(balanceWords(de, "today", sums, false, false)).toMatchObject({
      value: "11,5",
      unit: "kWh",
    });
    const facts = { sun: 14, cell: 2.5, buy: 5, sold: 7 };
    expect(factWords(de, "buy", facts, false).lines[1]).toBe(
      de.t("fact.sold", { energy: "7,0 kWh" }),
    );
  });

  test("energy-balance words its line for the period it shows, in English", () => {
    const en = tools("energy-balance", "en");
    expect(balanceWords(en, "month", sums, true, true).line).toBe("Own power · month");
    expect(balanceWords(en, "today", sums, false, true).line).toBe("Used today");
    expect(balanceWords(en, "week", undefined, true, true)).toEqual({
      value: "?",
      line: "Own power · week",
    });
  });

  test("energy-balance keeps a decimal while a number is small", () => {
    const en = tools("energy-balance", "en");
    const facts = { sun: 14.24, cell: 9.96, buy: 128.4, sold: 0 };
    expect(factWords(en, "sun", facts, true).value).toBe("14");
    expect(factWords(en, "sun", facts, false).value).toBe("14.2");
    expect(factWords(en, "cell", facts, true).value).toBe("10");
    expect(factWords(en, "buy", facts, false)).toEqual({
      value: "128",
      unit: "kWh",
      lines: ["Bought"],
    });
  });
});

describe("electricity-grid", () => {
  test("electricity grid reads its clean share, price and CO2 in German", () => {
    const de = tools("electricity-grid", "de");
    const price = { price: 0.18, unit: "EUR/kWh", state: "cheap" } as const;
    expect(cleanFact(de, 42, false).line).toBe(de.t("clean"));
    expect(cleanFact(de, 42, false).value.replace(/\s/g, " ")).toBe("42 %");
    expect(priceFact(de, price, false).value.replace(/\s/g, " ")).toBe("0,18 €");
    expect(priceFact(de, price, false).line).toBe(de.t("price", { price: "cheap" }));
    expect(co2Fact(de, 1204.6).value).toBe("1.205");
  });

  test("electricity grid reads English with no catalog", () => {
    const en = tools("electricity-grid", "en");
    const verdict = deriveVerdict({ fossilPct: 58, price: 0.1, cheapBelow: 0.2 });
    if (!verdict) throw new Error("no verdict");
    expect(verdictTexts(en, verdict.band)).toEqual(["Okay time"]);
    expect(whyLine(en, verdict)).toBe("Partly clean, and cheap right now");
    expect(cleanFact(en, verdict.cleanPct, false)).toEqual({ value: "42%", line: "Clean power" });
    expect(co2Fact(en, 120.5)).toEqual({ value: "121", unit: "g", line: "CO2 per kWh" });
  });
});

describe("batteries", () => {
  const battery = (id: string, level: number, state: string | null = String(level)) => ({
    entity: {
      id,
      friendlyName: id,
      state,
      reach: state === null ? "offline" : "online",
    } as unknown as EntityView,
    level,
    isAvailable: state !== null,
    isLow: level < 20,
  });

  test("batteries show 12,5 % in German", () => {
    expect(batteryPercent(tools("batteries", "de"), 12.5)).toBe(
      new Intl.NumberFormat("de", { style: "percent", maximumFractionDigits: 1 }).format(0.125),
    );
  });

  test("batteries sheet reads German from its catalog", () => {
    const de = language("batteries", "de");
    const t = languageTools(de).t;
    const view = render(() => (
      <WidgetLanguage {...de}>
        <BatteriesSheet
          batteries={[battery("sensor.a", 12.5), battery("sensor.b", 0, null)]}
          threshold={15}
        />
      </WidgetLanguage>
    ));
    expect(view.getByText(t("sheet.overview"))).toBeTruthy();
    expect(view.getByText(t("sheet.below", { threshold: 15 }))).toBeTruthy();
    const percent = batteryPercent(languageTools(de), 12.5);
    expect(
      view.getByText((_, el) => el?.textContent === percent && el.children.length === 0),
    ).toBeTruthy();
    expect(view.getAllByText(t("sheet.not-reporting")).length).toBe(2);
  });

  test("batteries sheet reads English with no catalog", () => {
    const view = render(() => (
      <WidgetLanguage {...language("batteries", "en")}>
        <BatteriesSheet batteries={[battery("sensor.a", 12.5)]} threshold={15} />
      </WidgetLanguage>
    ));
    expect(view.getByText("Below 15%")).toBeTruthy();
    expect(view.getByText("12.5%")).toBeTruthy();
  });
});
