import type { Kind } from "@glasshome/widget-contract";
import type { StateEntity, TranslationTools } from "@glasshome/widget-sdk";

type Tools = Pick<TranslationTools, "t" | "translateState">;

/** Home Assistant's word for `value` (the entity's own state by default), else the catalog's, else the value. */
export function stateWord(
  tools: Tools,
  entity: StateEntity,
  fallback: Readonly<Record<string, string>>,
  value: string | null = entity.state,
): string {
  if (value === null) return tools.translateState(entity);
  const word = tools.translateState(entity, { value });
  if (word !== value) return word;
  return Object.hasOwn(fallback, value) ? tools.t(fallback[value] ?? "") : word;
}

export function aggregateWord(
  tools: Tools,
  kind: Kind,
  sample: StateEntity | undefined,
  state: string,
  fallback: Readonly<Record<string, string>>,
): string {
  const entity: StateEntity = sample ?? { kind, state, reach: "online", deviceClass: null };
  return stateWord(tools, entity, fallback, state);
}
