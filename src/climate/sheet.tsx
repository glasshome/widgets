import {
  type EntityView,
  Icon,
  PanelSection,
  Slider,
  ToggleGroup,
  ToggleGroupItem,
  useEntityCommand,
  useTranslation,
  useWidget,
} from "@glasshome/widget-sdk";
import { For, Show } from "solid-js";
import type { Thermostat } from "../common";
import { fire } from "../common/command";
import { spaced } from "../common/text";
import { getHvacModeIcon, getModeColors } from "./utils";
import { degrees, fanWord, hvacWord, presetWord } from "./words";

const isRange = (e: EntityView) => typeof e.setpoint === "object";

interface Choice {
  value: string;
  label: string;
  icon?: string;
}

/** One pick among a few; the row wraps onto more lines when it runs out of width. */
function Choices(props: {
  label: string;
  items: Choice[];
  value: string | undefined;
  tone: string;
  onPick: (value: string) => void;
}) {
  return (
    <ToggleGroup
      aria-label={props.label}
      class="w-full"
      tone={props.tone}
      value={props.value ?? null}
      onChange={(v: string | null) => v && props.onPick(v)}
    >
      <For keyed={false} each={props.items}>
        {(c) => (
          <ToggleGroupItem value={c().value} aria-label={c().label}>
            <Show when={c().icon}>{(icon) => <Icon icon={icon()} width={18} />}</Show>
            {c().label}
          </ToggleGroupItem>
        )}
      </For>
    </ToggleGroup>
  );
}

export const climateHasExtras = (e: EntityView) =>
  (e.options.mode?.length ?? 0) > 1 ||
  (e.options.preset?.length ?? 0) > 0 ||
  (e.options.fanMode?.length ?? 0) > 0 ||
  isRange(e);

/**
 * What the climate tile cannot show: every mode, presets, fan speed, both ends of a range.
 * A sheet with no climate tile beside it passes `targetLabel` to get the single setpoint too.
 */
export function ClimateSheet(props: {
  entity: EntityView;
  thermostat: Thermostat;
  targetLabel?: string;
}) {
  const widget = useWidget();
  const tools = useTranslation();
  const { t } = tools;
  const thermostat = () => props.entity;
  const mode = useEntityCommand(thermostat, "mode");
  const preset = useEntityCommand(thermostat, "preset");
  const fanMode = useEntityCommand(thermostat, "fanMode");

  const hvacMode = () => props.entity.state ?? "off";
  const tone = () => getModeColors(hvacMode(), widget.colorScheme() === "dark").color;
  const hvacModes = () => props.entity.options.mode ?? [];
  const presets = () => props.entity.options.preset ?? [];
  const fanModes = () => props.entity.options.fanMode ?? [];
  const setpoints = () => props.thermostat.setpoints;
  const band = () => {
    const v = setpoints().values();
    return v.length === 2 ? v : undefined;
  };
  const target = () => {
    const v = setpoints().values();
    return props.targetLabel !== undefined && v.length === 1 ? v[0] : undefined;
  };
  const reading = () => {
    const t = props.entity.current;
    return t === undefined ? [] : [t];
  };
  const ends = (): [string, string] => [
    getModeColors("heat", widget.colorScheme() === "dark").color,
    getModeColors("cool", widget.colorScheme() === "dark").color,
  ];

  return (
    <>
      <Show when={target() !== undefined}>
        <PanelSection label={`${props.targetLabel} · ${degrees(tools, target() ?? 0)}°`}>
          <Slider
            value={[target() ?? 0]}
            min={props.thermostat.min()}
            max={props.thermostat.max()}
            step={props.thermostat.step()}
            fillTone={tone()}
            markers={reading()}
            onChange={(next) => setpoints().setPending(next)}
            onChangeEnd={(next) => setpoints().commitValues(next)}
            aria-label={t("climate.controls.target")}
          />
        </PanelSection>
      </Show>
      <Show when={hvacModes().length > 1}>
        <PanelSection label={t("climate.controls.mode")}>
          <Choices
            label={t("climate.controls.mode")}
            tone={tone()}
            value={hvacMode()}
            items={hvacModes().map((m) => ({
              value: m,
              label: hvacWord(tools, props.entity, m, spaced),
              icon: getHvacModeIcon(m),
            }))}
            onPick={(m) => fire(mode.run(m))}
          />
        </PanelSection>
      </Show>
      <Show when={band()}>
        {(v) => (
          <PanelSection
            label={t("climate.sheet.band", {
              low: degrees(tools, v()[0]),
              high: degrees(tools, v()[1]),
            })}
          >
            <Slider
              value={v()}
              min={props.thermostat.min()}
              max={props.thermostat.max()}
              step={props.thermostat.step()}
              minStepsBetweenThumbs={1}
              thumbColors={ends()}
              fillTone={ends()}
              markers={reading()}
              onChange={(next) => setpoints().setPending(next)}
              onChangeEnd={(next) => setpoints().commitValues(next)}
              aria-label={t("climate.sheet.comfort-range")}
            />
          </PanelSection>
        )}
      </Show>
      <Show when={presets().length}>
        <PanelSection label={t("climate.sheet.preset")}>
          <Choices
            label={t("climate.sheet.preset")}
            tone={tone()}
            value={props.entity.preset}
            items={presets().map((p) => ({ value: p, label: presetWord(tools, props.entity, p) }))}
            onPick={(p) => fire(preset.run(p))}
          />
        </PanelSection>
      </Show>
      <Show when={fanModes().length}>
        <PanelSection label={t("climate.sheet.fan")}>
          <Choices
            label={t("climate.sheet.fan")}
            tone={tone()}
            value={props.entity.fanMode}
            items={fanModes().map((f) => ({
              value: f,
              label: fanWord(tools, props.entity, f, spaced),
            }))}
            onPick={(f) => fire(fanMode.run(f))}
          />
        </PanelSection>
      </Show>
    </>
  );
}
