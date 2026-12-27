import { describe, expect, test } from "bun:test";
import { languageTools } from "@glasshome/widget-sdk/testing/tools";
import { language } from "../../tests/catalog";
import { describePower, formatEnergy, formatMoney, formatPower, formatPrice } from "./formatting";

const tools = languageTools(language("energy-flow", "en"));

describe("formatPower", () => {
  test("roadmap fixtures", () => {
    expect(formatPower(850, tools)).toBe("850 W");
    expect(formatPower(3200, tools)).toBe("3.2 kW");
  });

  test("below 1000 → integer watts", () => {
    expect(formatPower(0, tools)).toBe("0 W");
    expect(formatPower(999, tools)).toBe("999 W");
  });

  test("1000-9999 → one-decimal kW", () => {
    expect(formatPower(1000, tools)).toBe("1.0 kW");
    expect(formatPower(9999, tools)).toBe("10.0 kW");
  });

  test("≥10000 → integer kW", () => {
    expect(formatPower(12000, tools)).toBe("12 kW");
    expect(formatPower(12400, tools)).toBe("12 kW");
  });
});

describe("formatEnergy", () => {
  test("roadmap fixtures", () => {
    expect(formatEnergy(8400, tools)).toBe("8.4 kWh");
    expect(formatEnergy(320, tools)).toBe("320 Wh");
  });

  test("below 1000 → integer Wh", () => {
    expect(formatEnergy(999, tools)).toBe("999 Wh");
  });

  test("1000-9999 → one-decimal kWh", () => {
    expect(formatEnergy(1000, tools)).toBe("1.0 kWh");
    expect(formatEnergy(9999, tools)).toBe("10.0 kWh");
  });

  test("≥10000 → integer kWh (consistent with formatPower)", () => {
    expect(formatEnergy(10000, tools)).toBe("10 kWh");
    expect(formatEnergy(18400, tools)).toBe("18 kWh");
    expect(formatEnergy(120000, tools)).toBe("120 kWh");
  });
});

describe("describePower", () => {
  test("label and formatted power", () => {
    expect(describePower("Solar", 3200, tools)).toBe("Solar: 3.2 kW");
  });
});

describe("formatMoney", () => {
  test("prefixes the currency symbol with two decimals", () => {
    expect(formatMoney(0.42, "€", tools)).toBe("€0.42");
  });

  test("uses magnitude so callers phrase the sign", () => {
    expect(formatMoney(-0.45, "€", tools)).toBe("€0.45");
  });

  test("respects an arbitrary symbol", () => {
    expect(formatMoney(1.5, "kr", tools)).toBe("kr1.50");
  });
});

describe("formatMoney in German", () => {
  test("money follows the German catalog's order", () => {
    expect(formatMoney(12.3, "€", languageTools(language("energy-flow", "de")))).toContain("12,30");
  });
});

describe("formatPrice", () => {
  const price = (value: number, unit: string, tag: "en" | "de" = "en") =>
    formatPrice(value, unit, languageTools(language("energy-flow", tag))).replace(/\s/g, " ");

  test("a currency code is written the way the language writes money", () => {
    expect(price(0.18, "EUR/kWh")).toBe("€0.18");
    expect(price(0.18, "EUR/kWh", "de")).toBe("0,18 €");
  });

  test("any other unit stands after the number", () => {
    expect(price(18, "ct/kWh")).toBe("18 ct");
    expect(price(0.18, "€/kWh")).toBe("0.18 €");
    expect(price(18.25, "öre/kWh")).toBe("18.3 öre");
  });

  test("a price without a unit is its number", () => {
    expect(price(0.18, "")).toBe("0.18");
  });
});
