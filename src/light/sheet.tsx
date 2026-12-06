import {
  Button,
  type EntityView,
  Icon,
  PanelEntityRow,
  PanelRows,
  PanelSection,
  useEntityCommand,
  useTranslation,
} from "@glasshome/widget-sdk";
import { createMemo, createSignal, flush, For, Show } from "solid-js";
import { fire } from "../common/command";
import { effectsOf, LightColour, takesWhite } from "../common/light-colour";
import { ModeChips } from "../common/mode-chips";

export const lightHasExtras = (entities: readonly EntityView[]) =>
  entities.length > 1 || entities.some((e) => takesWhite(e) || effectsOf(e).length > 0);

/** What the light tile cannot show: colour, each lamp of a group (hold one to set it alone), effects. */
export function LightSheet(props: { entities: readonly EntityView[]; name: string }) {
  const { t } = useTranslation();
  const isGroup = () => props.entities.length > 1;
  const [focus, setFocus] = createSignal<string>();
  const scope = createMemo(() => {
    const id = focus();
    const one = id ? props.entities.find((e) => e.id === id) : undefined;
    return one ? [one] : props.entities;
  });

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
      <Show when={focus()}>
        {(id) => (
          <>
            <div class="glasshome-sheet-actions">
              <Button variant="outline" size="sm" onClick={() => setFocus(undefined)}>
                <Icon icon="mdi:chevron-left" />
                {t("light.sheet.all-lamps")}
              </Button>
            </div>
            <PanelSection label={t("light.sheet.lamp")}>
              <PanelRows>
                <PanelEntityRow entityId={id()} within={props.name} />
              </PanelRows>
            </PanelSection>
          </>
        )}
      </Show>
      <LightColour lamps={scope()} />
      <Show when={isGroup() && !focus()}>
        <PanelSection label={t("light.sheet.lamps-hint")}>
          <PanelRows>
            <For keyed={false} each={props.entities}>
              {(e) => (
                <PanelEntityRow
                  entityId={e().id}
                  within={props.name}
                  onHold={() => setFocus(e().id)}
                />
              )}
            </For>
          </PanelRows>
        </PanelSection>
      </Show>
      <Show when={effects().length}>
        <PanelSection label={t("light.sheet.effects")}>
          <ModeChips modes={effects()} active={activeEffect()} capitalize onSelect={setEffect} />
        </PanelSection>
      </Show>
    </>
  );
}
