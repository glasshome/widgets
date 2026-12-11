import type { Kind, StateEntity, TranslationTools } from "@glasshome/widget-sdk";

export function aggregateWord(
  tools: Pick<TranslationTools, "translateState">,
  kind: Kind,
  sample: StateEntity | undefined,
  state: string,
): string {
  const entity: StateEntity = sample ?? { kind, state, reach: "online", deviceClass: null };
  return tools.translateState(entity, { value: state });
}
