import {
  type EntityView,
  Sheet,
  Slider,
  useEntityCommand,
  useTranslation,
  useWidget,
  Widget,
} from "@glasshome/widget-sdk";
import { Show } from "solid-js";
import type { Thermostat } from "../common";
import { fire } from "../common/command";
import { spaced } from "../common/text";
import { getHvacModeIcon, getModeColors } from "./utils";
import { degrees, fanWord, hvacWord, presetWord } from "./words";

const isRange = (e: EntityView) => typeof e.setpoint === "object";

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
        <Sheet.Section label={`${props.targetLabel} · ${degrees(tools, target() ?? 0)}°`}>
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
        </Sheet.Section>
      </Show>
      <Show when={hvacModes().length > 1}>
        <Sheet.Section label={t("climate.controls.mode")}>
          <Widget.Choice
            label={t("climate.controls.mode")}
            tone={tone()}
            value={hvacMode()}
            options={hvacModes().map((m) => ({
              value: m,
              label: hvacWord(tools, props.entity, m, spaced),
              icon: getHvacModeIcon(m),
            }))}
            onChange={(m) => fire(mode.run(m))}
          />
        </Sheet.Section>
      </Show>
      <Show when={band()}>
        {(v) => (
          <Sheet.Section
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
          </Sheet.Section>
        )}
      </Show>
      <Show when={presets().length}>
        <Sheet.Section label={t("climate.sheet.preset")}>
          <Widget.Choice
            label={t("climate.sheet.preset")}
            tone={tone()}
            value={props.entity.preset}
            options={presets().map((p) => ({
              value: p,
              label: presetWord(tools, props.entity, p),
            }))}
            onChange={(p) => fire(preset.run(p))}
          />
        </Sheet.Section>
      </Show>
      <Show when={fanModes().length}>
        <Sheet.Section label={t("climate.sheet.fan")}>
          <Widget.Choice
            label={t("climate.sheet.fan")}
            tone={tone()}
            value={props.entity.fanMode}
            options={fanModes().map((f) => ({
              value: f,
              label: fanWord(tools, props.entity, f, spaced),
            }))}
            onChange={(f) => fire(fanMode.run(f))}
          />
        </Sheet.Section>
      </Show>
    </>
  );
}
