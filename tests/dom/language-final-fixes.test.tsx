import { fireEvent, render, screen } from "@solidjs/testing-library";
import type { EntityView } from "@glasshome/widget-sdk";
import { WidgetLanguage } from "@glasshome/widget-sdk/testing";
import { languageTools } from "@glasshome/widget-sdk/testing/tools";
import { createSignal, flush } from "solid-js";
import { type HostWidgetContext, WidgetCtx } from "@glasshome/widget-sdk/host";
import type { MaterialTerms } from "@glasshome/widget-sdk";
import { describe, expect, test } from "vitest";
import { AreaSheet } from "../../src/area/sheet";
import { calculateMetrics, groupEntitiesByDomain } from "../../src/area/utils";
import { buildPills } from "../../src/area/words";
import { groupOnLine } from "../../src/common/group-on";
import { formatMoney } from "../../src/_energy-shared/formatting";
import { SensorSheet } from "../../src/sensor/sheet";
import { binarySensorClass } from "../../src/binary-sensor/utils";
import { sensorClass } from "../../src/sensor/utils";
import { catalogsOf, language } from "../catalog";

const tools = (dir: string, tag: "en" | "fr" | "de") => languageTools(language(dir, tag));

const word = (dir: string, tag: string, key: string): string => {
  const parts = catalogsOf(dir)[tag]?.[key];
  if (parts?.length !== 1 || typeof parts[0] !== "string") throw new Error(`${dir} ${tag} ${key}`);
  return parts[0];
};

const entity = (id: string, state: string, extra: Record<string, unknown> = {}) =>
  ({
    id,
    kind: id.split(".")[0],
    state,
    reach: "online",
    on: state !== "off",
    can: {},
    options: {},
    range: {},
    deviceClass: null,
    friendlyName: id,
    ...extra,
  }) as unknown as EntityView;

const thermostat = entity("climate.hall", "heat_cool", {
  friendlyName: "Flur",
  can: { setpoint: true, mode: true, preset: true, fanMode: true },
  options: {
    mode: ["off", "heat", "cool", "heat_cool"],
    preset: ["eco"],
    fanMode: ["auto", "low"],
  },
  setpoint: { low: 19, high: 24 },
  current: 21,
  range: { setpoint: { min: 7, max: 35, step: 0.5 } },
});

const digitsOut = (text: string) => text.replace(/\d+/g, "#");

describe("the area's thermostat sheet", () => {
  test("the area sheet words the thermostat in German, with no catalog key on screen", () => {
    const area = {
      id: "hall",
      name: "Flur",
      entities: [thermostat],
    } as unknown as Parameters<typeof AreaSheet>[0]["area"];
    const view = render(() => (
      <WidgetLanguage {...language("area", "de")}>
        <AreaSheet
          area={area}
          metrics={calculateMetrics(groupEntitiesByDomain(area.entities))}
          entry="climate.hall"
        />
      </WidgetLanguage>
    ));
    expect(view.getAllByText(word("area", "de", "climate.controls.mode")).length).toBeGreaterThan(
      0,
    );
    expect(view.getAllByText(word("area", "de", "climate.sheet.preset")).length).toBeGreaterThan(0);
    expect(view.getAllByText(word("area", "de", "climate.sheet.fan")).length).toBeGreaterThan(0);
    expect(view.container.textContent).not.toMatch(/\bclimate\.[a-z-]+\.[a-z-]+/);
  });

  test("the area pill and the climate widget word heat_cool the same way", () => {
    const groups = groupEntitiesByDomain([thermostat]);
    const de = tools("area", "de");
    const pill = buildPills(de, calculateMetrics(groups), groups).find(
      (p) => p.action === "climate",
    );
    expect(pill?.state.startsWith(word("climate", "de", "climate.mode.heat-cool"))).toBe(true);
  });
});

describe("a count takes a plural", () => {
  test("a group line of one reads differently from a group of two in French", () => {
    const fr = tools("light", "fr");
    expect(digitsOut(groupOnLine(fr, 1, 3))).not.toBe(digitsOut(groupOnLine(fr, 2, 3)));
  });

  test("the low-battery count reads differently for one and two in French", () => {
    const fr = tools("batteries", "fr");
    expect(digitsOut(fr.t("batteries.low", { count: 1 }))).not.toBe(
      digitsOut(fr.t("batteries.low", { count: 2 })),
    );
  });

  test("a group line in English keeps its words", () => {
    expect(groupOnLine(tools("light", "en"), 1, 3)).toBe("1 of 3 on");
  });
});

describe("money", () => {
  test("a German amount puts the number before the currency", () => {
    expect(formatMoney(0.45, "€", tools("energy-flow", "de"))).toBe("0,45\u00a0€");
  });

  test("an English amount keeps the currency first", () => {
    expect(formatMoney(0.45, "€", tools("energy-flow", "en"))).toBe("€0.45");
  });
});

describe("sensor words", () => {
  test("an unmapped device class reads the widget's generic name", () => {
    const de = tools("sensor", "de");
    expect(sensorClass(de, "wind_speed")).toBe(word("sensor", "de", "sensor.name"));
    expect(binarySensorClass(tools("binary-sensor", "de"), "a_class_no_map_names")).toBe(
      word("binary-sensor", "de", "binary-sensor.name"),
    );
  });

  test("the sensor sheet words an unavailable reading in German", () => {
    const view = render(() => (
      <WidgetLanguage {...language("sensor", "de")}>
        <SensorSheet entities={[entity("sensor.a", "unavailable", { friendlyName: "Aussen" })]} />
      </WidgetLanguage>
    ));
    expect(view.container.textContent).not.toContain("unavailable");
  });

  test("the sensor sheet's chosen range survives closing and opening it", () => {
    const values = new Map<string, unknown>();
    const [version, setVersion] = createSignal(0);
    const state = {
      read: (key: string) => {
        version();
        return values.get(key);
      },
      write: (key: string, value: unknown) => {
        values.set(key, value);
        setVersion((n) => n + 1);
        return Object.freeze({ kind: "ok" as const });
      },
    };
    const host: HostWidgetContext = {
      updateConfig: () => {},
      canCall: () => true,
      dashboard: () => null,
      viewer: () => ({ name: null }),
      material: () => ({ id: "plain", terms: {} as MaterialTerms }),
      onHoldable: () => {},
      onHeld: () => {},
      state,
    };
    const sheet = () => (
      <WidgetCtx value={host}>
        <SensorSheet entities={[entity("sensor.a", "21")]} />
      </WidgetCtx>
    );
    const sixHours = () => screen.getByRole("button", { name: "sensor.range.6h" });
    const first = render(sheet);
    fireEvent.click(sixHours());
    flush();
    expect(sixHours().getAttribute("aria-pressed")).toBe("true");
    first.unmount();
    render(sheet);
    expect(sixHours().getAttribute("aria-pressed")).toBe("true");
  });
});
