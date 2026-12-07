import {
  type EntityView,
  Sheet,
  useEntityCommand,
  useTranslation,
  Widget,
} from "@glasshome/widget-sdk";
import { createMemo, createSignal, flush, Show } from "solid-js";
import { fire } from "../common/command";
import { effectsOf, LightColour, takesWhite } from "../common/light-colour";

const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const lightHasExtras = (entities: readonly EntityView[]) =>
  entities.some((e) => takesWhite(e) || effectsOf(e).length > 0);

/** What the light tile cannot show: colour and effects, for the lamps in scope. */
export function LightSheet(props: { entities: readonly EntityView[] }) {
  const { t } = useTranslation();
  const scope = () => props.entities;

  const effects = createMemo(() => [...new Set(scope().flatMap(effectsOf))]);
  const activeEffect = () =>
    scope().find((e) => e.state === "on" && e.effect !== undefined)?.effect;
  const [picked, setPicked] = createSignal<string>();
  const effectLamps = createMemo(() => {
    const effect = picked();
    return effect === undefined ? [] : scope().filter((e) => effectsOf(e).includes(effect));
  });
  const effectCommand = useEntityCommand(effectLamps, "effect");
  const setEffect = (effect: string) => {
    setPicked(effect);
    flush();
    fire(effectCommand.run(effect));
  };

  return (
    <>
      <LightColour lamps={scope()} />
      <Show when={effects().length}>
        <Sheet.Section label={t("light.sheet.effects")}>
          <Widget.Choice
            label={t("light.sheet.effects")}
            value={activeEffect()}
            options={effects().map((value) => ({ value, label: titleCase(value) }))}
            onChange={setEffect}
          />
        </Sheet.Section>
      </Show>
    </>
  );
}
