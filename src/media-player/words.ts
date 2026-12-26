import type { EntityView, StateEntity, TranslationTools } from "@glasshome/widget-sdk";
import { capitalised } from "../common/text";
import { faceOf } from "./songs";

export function mediaStateWord(
  tools: Pick<TranslationTools, "t" | "translateState">,
  entity: StateEntity,
): string {
  const word = tools.translateState(entity);
  return word === entity.state ? capitalised(word) : word;
}

/** What a player with no song on says; one that is only "on" says that. */
export const restWord = (
  tools: Pick<TranslationTools, "t" | "translateState">,
  entity: EntityView,
) =>
  faceOf(entity) === "idle" && entity.state !== "on"
    ? tools.t("sub.nothing")
    : mediaStateWord(tools, entity);

export const volumeText = (tools: Pick<TranslationTools, "formatNumber">, percent: number) =>
  tools.formatNumber(percent / 100, { style: "percent" });
