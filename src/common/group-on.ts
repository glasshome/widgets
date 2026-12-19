import type { TranslationTools } from "@glasshome/widget-sdk";
import { groupLine } from "./group";

/** Its own file: a widget's catalog must hold every key literal its imports name, so lock and cover must not import these. */
export function groupOnLine(
  tools: Pick<TranslationTools, "t">,
  active: number,
  total: number,
): string {
  return groupLine(tools, active, total, {
    all: "group.all-on",
    none: "group.all-off",
    some: "group.some-on",
  });
}
