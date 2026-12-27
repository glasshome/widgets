import type { TranslationTools } from "@glasshome/widget-sdk";

export type EnergyTools = Pick<TranslationTools, "t" | "formatNumber">;

export const MISSING = "?";

export interface FlowState {
  solarW?: number;
  gridImportW?: number;
  gridExportW?: number;
  batteryChargeW?: number;
  batteryDischargeW?: number;
  homeW?: number;
}

function scaled(value: number, decimals: number, tools: EnergyTools): string {
  return tools.formatNumber(value, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatPower(watts: number, tools: EnergyTools): string {
  const abs = Math.abs(watts);
  if (abs < 1000) {
    return `${scaled(Math.round(watts), 0, tools)} W`;
  }
  const kw = watts / 1000;
  if (abs >= 10000) {
    return `${scaled(Math.round(kw), 0, tools)} kW`;
  }
  return `${scaled(kw, 1, tools)} kW`;
}

export function formatEnergy(wh: number, tools: EnergyTools): string {
  const abs = Math.abs(wh);
  if (abs < 1000) {
    return `${scaled(Math.round(wh), 0, tools)} Wh`;
  }
  const kwh = wh / 1000;
  if (abs >= 10000) {
    return `${scaled(Math.round(kwh), 0, tools)} kWh`;
  }
  return `${scaled(kwh, 1, tools)} kWh`;
}

export function describePower(label: string, watts: number, tools: EnergyTools): string {
  return tools.t("labelled-power", { label, power: formatPower(watts, tools) });
}

// Magnitude only: callers phrase the sign as costs or earns.
export function formatMoney(amount: number, currency: string, tools: EnergyTools): string {
  return tools.t("money", { currency, amount: scaled(Math.abs(amount), 2, tools) });
}

/** Two decimals under 10, one from there, none for a whole number. */
function gridNumber(tools: EnergyTools, value: number): string {
  const digits = Number.isInteger(value) ? 0 : value < 10 ? 2 : 1;
  return scaled(value, digits, tools);
}

/** A price in its sensor's own unit, without what it is per: `EUR/kWh` is money, `ct/kWh` is ct. */
export function formatPrice(price: number, unit: string, tools: EnergyTools): string {
  const money = unit.split("/")[0]?.trim() ?? "";
  if (/^[A-Z]{3}$/.test(money)) {
    return tools.formatNumber(price, {
      style: "currency",
      currency: money,
      currencyDisplay: "narrowSymbol",
    });
  }
  return money ? `${gridNumber(tools, price)} ${money}` : gridNumber(tools, price);
}
