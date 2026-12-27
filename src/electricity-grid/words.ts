import type { TranslationTools } from "@glasshome/widget-sdk";
import { emsOf } from "../_energy-shared/ems";
import { type EnergyTools, formatPrice, MISSING } from "../_energy-shared/formatting";
import type { Band, PriceState, Verdict } from "./verdict";

type Tools = Pick<TranslationTools, "t">;

const VERDICTS: Record<Band, readonly string[]> = {
  clean: ["verdict.clean"],
  mixed: ["verdict.mixed"],
  dirty: ["verdict.dirty", "verdict.dirty-short"],
};
const WHY: Record<Band, string> = { clean: "why.clean", mixed: "why.mixed", dirty: "why.dirty" };

/** The verdict, and a shorter way to say it where there is one. */
export const verdictTexts = ({ t }: Tools, band: Band): string[] =>
  VERDICTS[band].map((key) => t(key));

export const whyLine = ({ t }: Tools, { band, price }: Pick<Verdict, "band" | "price">): string =>
  t(WHY[band], { price });

/** The first line that is whole in `room`, at a font of `size` px. */
export function whyThatFits(
  tools: EnergyTools,
  verdict: Pick<Verdict, "band" | "price" | "cleanPct">,
  room: number,
  size: number,
): string {
  const why = whyLine(tools, verdict);
  if (emsOf(why) * size <= room) return why;
  return verdict.price === "unknown"
    ? tools.t("clean-share", { share: percent(tools, verdict.cleanPct) })
    : tools.t("price", { price: verdict.price });
}

export interface Fact {
  value: string;
  unit?: string;
  line: string;
}

export const percent = (tools: EnergyTools, share: number): string =>
  tools.formatNumber(share / 100, { style: "percent" });

export const cleanFact = (tools: EnergyTools, cleanPct: number, small: boolean): Fact => ({
  value: percent(tools, cleanPct),
  line: tools.t(small ? "clean-short" : "clean"),
});

export interface Price {
  price: number | null;
  unit: string;
  state: PriceState;
}

export function priceFact(tools: EnergyTools, { price, unit, state }: Price, small: boolean): Fact {
  const per = tools.t("per", { unit: unit.split("/")[1]?.trim() || "kWh" });
  return {
    value: price === null ? MISSING : formatPrice(price, unit, tools),
    line: small || state === "unknown" ? per : tools.t("price", { price: state }),
  };
}

export const co2Fact = (tools: EnergyTools, co2: number | null): Fact => ({
  value: co2 === null ? MISSING : tools.formatNumber(Math.round(co2)),
  unit: co2 === null ? undefined : "g",
  line: tools.t("co2"),
});
