import { type EnergyTools, formatPower } from "../_energy-shared/formatting";

export type Mode = "live" | "today" | "week" | "month";

export interface BalanceInput {
  mode: Mode;
  /** Undefined while the live sensor has no reading. */
  produced: number | undefined;
  consumed: number | undefined;
  unit: "W" | "kWh";
  hasSolar: boolean;
}

export interface Readout {
  value: string;
  unit: string;
  caption: string;
  tone: "surplus" | "draw" | "balanced";
}

const oneDecimal = (tools: EnergyTools, v: number) =>
  tools.formatNumber(v, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const kwh = (tools: EnergyTools, v: number) => `${oneDecimal(tools, Math.round(v * 10) / 10)} kWh`;

const MISSING = "--";

export function balanceReadout(tools: EnergyTools, input: BalanceInput): Readout {
  const caption = (key: string) => tools.t(key, { when: input.mode });
  const balanced: Readout = {
    value: tools.t("balanced"),
    unit: "",
    caption: caption("caption.balanced"),
    tone: "balanced",
  };
  const { produced, consumed } = input;
  if (produced === undefined || consumed === undefined) return { ...balanced, value: MISSING };
  const surplus = caption("caption.surplus");
  const drawn = caption(input.hasSolar ? "caption.top-up" : "caption.from-grid");
  if (input.unit === "W") {
    const diff = produced - consumed;
    if (Math.abs(diff) < 50) return balanced;
    if (diff > 0) {
      return { value: `+${formatPower(diff, tools)}`, unit: "", caption: surplus, tone: "surplus" };
    }
    return { value: `−${formatPower(-diff, tools)}`, unit: "", caption: drawn, tone: "draw" };
  }
  // Difference of the rounded values the bars display, so the header adds up.
  const pr = Math.round(produced * 10) / 10;
  const cr = Math.round(consumed * 10) / 10;
  const diff = Math.round((pr - cr) * 10) / 10;
  if (Math.abs(diff) < 0.05) return balanced;
  if (diff > 0) {
    return { value: `+${oneDecimal(tools, diff)}`, unit: "kWh", caption: surplus, tone: "surplus" };
  }
  return {
    value: `−${oneDecimal(tools, Math.abs(diff))}`,
    unit: "kWh",
    caption: drawn,
    tone: "draw",
  };
}

export function balanceSubLine(tools: EnergyTools, input: BalanceInput): string | undefined {
  if (!input.hasSolar) return undefined;
  const fmt = (v: number | undefined) => {
    if (v === undefined) return MISSING;
    return input.unit === "W" ? formatPower(v, tools) : kwh(tools, v);
  };
  return tools.t("sub", { solar: fmt(input.produced), home: fmt(input.consumed) });
}
