import {
  type EntityView,
  Icon,
  Sheet,
  Toggle,
  useEntityCommand,
  useTranslation,
  Widget,
} from "@glasshome/widget-sdk";
import { createSignal, flush, Show } from "solid-js";
import { fire } from "../common/command";
import { presetWord } from "./words";

const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replaceAll("_", " ");

const presetsOf = (e: EntityView | undefined) => e?.options.preset ?? [];
const oscillatingOf = (e: EntityView | undefined) => e?.oscillating;
const directionOf = (e: EntityView | undefined) => e?.direction;

export const fanHasExtras = (entities: readonly EntityView[]) => {
  const single = entities.length === 1 ? entities[0] : undefined;
  return (
    presetsOf(entities[0]).length > 0 ||
    oscillatingOf(single) !== undefined ||
    directionOf(single) !== undefined
  );
};

/** What the fan tile cannot show: every preset, oscillation and direction. */
export function FanSheet(props: {
  entities: readonly EntityView[];
  presetIcon: (preset: string) => string;
}) {
  const tools = useTranslation();
  const { t } = tools;
  const primary = () => props.entities[0];
  const single = () => (props.entities.length === 1 ? primary() : undefined);
  const all = () => props.entities;
  const [picked, setPicked] = createSignal<string>();
  const presetCommand = useEntityCommand(
    () => props.entities.filter((e) => presetsOf(e).includes(picked() ?? "")),
    "preset",
  );
  const oscillate = useEntityCommand(all, "oscillating");
  const turn = useEntityCommand(all, "direction");

  const presets = () => presetsOf(primary());
  const presetLabel = (p: string) => presetWord(tools, primary(), p, titleCase);
  const preset = () => primary()?.preset;
  const oscillating = () => oscillatingOf(single());
  const direction = () => directionOf(single());

  return (
    <>
      <Show when={presets().length}>
        <Sheet.Section label={t("fan.preset.label")}>
          <Widget.Choice
            label={t("fan.preset.label")}
            value={preset()}
            options={presets().map((p) => ({
              value: p,
              label: presetLabel(p),
              icon: props.presetIcon(p),
            }))}
            onChange={(p) => {
              setPicked(p);
              flush();
              fire(presetCommand.run(p));
            }}
          />
        </Sheet.Section>
      </Show>
      <Show when={oscillating() !== undefined || direction() !== undefined}>
        <Sheet.Section label={t("fan.sheet.air-flow")}>
          <div class="glasshome-sheet-actions">
            <Show when={oscillating() !== undefined}>
              <Toggle
                variant="outline"
                pressed={oscillating() === true}
                onChange={(on: boolean) => fire(oscillate.run(on))}
              >
                <Icon icon="mdi:arrow-oscillating" width={18} />
                {t("fan.sheet.oscillate")}
              </Toggle>
            </Show>
            <Show when={direction() !== undefined}>
              <Widget.Choice
                label={t("fan.sheet.direction")}
                value={direction()}
                options={[
                  { value: "forward", label: t("fan.sheet.forward"), icon: "mdi:rotate-right" },
                  { value: "reverse", label: t("fan.sheet.reverse"), icon: "mdi:rotate-left" },
                ]}
                onChange={(d) => {
                  if (d === "forward" || d === "reverse") fire(turn.run(d));
                }}
              />
            </Show>
          </div>
        </Sheet.Section>
      </Show>
    </>
  );
}
