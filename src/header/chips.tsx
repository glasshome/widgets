import { useTranslation, Widget } from "@glasshome/widget-sdk";
import { type Accessor, For, Show } from "solid-js";
import type { ResolvedChip } from "./items";

function chipLabel(t: (key: string) => string, chip: ResolvedChip): string {
  return chip.labelKey ? t(chip.labelKey) : (chip.label ?? "");
}

function ChipValue(props: { chip: ResolvedChip }) {
  const { t } = useTranslation();
  return (
    <>
      <Show when={props.chip.value}>
        <span class="header-chip-value">{props.chip.value}</span>
      </Show>
      <Show when={props.chip.wordKey}>
        {(key) => (
          <span class="header-chip-word">{t(key(), { count: props.chip.ids.length })}</span>
        )}
      </Show>
    </>
  );
}

function ActionChip(props: { chip: ResolvedChip; run: (chip: ResolvedChip) => void }) {
  const { t } = useTranslation();
  return (
    <Widget.Action
      icon={props.chip.icon}
      class={props.chip.tone ? `header-chip ${props.chip.tone}` : "header-chip"}
      aria-label={chipLabel(t, props.chip)}
      run={() => {
        if (props.chip.command) props.run(props.chip);
      }}
    >
      <ChipValue chip={props.chip} />
    </Widget.Action>
  );
}

function ReadingChip(props: { chip: ResolvedChip }) {
  const { t } = useTranslation();
  return (
    <span class="header-chip cursor-default" role="img" aria-label={chipLabel(t, props.chip)}>
      <Widget.Chip icon={props.chip.icon}>
        <ChipValue chip={props.chip} />
      </Widget.Chip>
    </span>
  );
}

/** Keyed by position, so a new array of chips updates each chip's fields in place. */
export function HeaderChips(props: { chips: ResolvedChip[]; run: (chip: ResolvedChip) => void }) {
  // A chip that changes kind mounts the other kind.
  const chip = (at: Accessor<ResolvedChip>) => (
    <Show when={at().command} fallback={<ReadingChip chip={at()} />}>
      <ActionChip chip={at()} run={props.run} />
    </Show>
  );
  return (
    <div class="header-chips">
      <For keyed={false} each={props.chips}>
        {chip}
      </For>
    </div>
  );
}
