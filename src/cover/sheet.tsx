import {
  type EntityView,
  PanelEntityRow,
  PanelRow,
  PanelRows,
  PanelSection,
  useEntityCommand,
  useTranslation,
} from "@glasshome/widget-sdk";
import { createMemo, createSignal, For, Show } from "solid-js";
import { fire } from "../common/command";
import { getCoverCapabilities, getCoverTiltPosition } from "./cover-entity";

const hasSlats = (e: EntityView | undefined) => {
  const caps = getCoverCapabilities(e);
  return caps.canSetTiltPosition || caps.canOpenTilt || caps.canCloseTilt;
};

export const coverHasExtras = (entities: readonly EntityView[]) =>
  entities.length > 1 || hasSlats(entities[0]);

/** What the cover tile cannot show: each cover of a group, one at a time, or a single cover's slats. */
export function CoverSheet(props: { entities: readonly EntityView[]; name: string }) {
  const { t } = useTranslation();
  return (
    <Show
      when={props.entities.length > 1}
      fallback={<Show when={props.entities[0]}>{(e) => <SlatsSection entity={e()} />}</Show>}
    >
      <PanelSection label={t("cover.sheet.covers")}>
        <PanelRows>
          <For keyed={false} each={props.entities}>
            {(e) => <PanelEntityRow entityId={e().id} within={props.name} />}
          </For>
        </PanelRows>
      </PanelSection>
    </Show>
  );
}

function SlatsSection(props: { entity: EntityView }) {
  const { t, formatNumber } = useTranslation();
  const caps = createMemo(() => getCoverCapabilities(props.entity));
  const tilt = createMemo(() => getCoverTiltPosition(props.entity));
  const [shown, setShown] = createSignal(() => tilt() ?? 0);
  const slats = useEntityCommand(() => props.entity, "tilt");
  // Slats that only open and close take the ends of the range.
  const tiltTo = (end: 0 | 100) => fire(slats.run(end));

  return (
    <PanelSection label={t("cover.sheet.slats")}>
      <Show
        when={caps().canSetTiltPosition && tilt() !== null}
        fallback={
          <PanelRows>
            <Show when={caps().canOpenTilt}>
              <PanelRow
                icon="mdi:blinds-horizontal"
                name={t("cover.sheet.open-slats")}
                on={false}
                onTap={() => tiltTo(100)}
              />
            </Show>
            <Show when={caps().canCloseTilt}>
              <PanelRow
                icon="mdi:blinds-horizontal-closed"
                name={t("cover.sheet.close-slats")}
                on={false}
                onTap={() => tiltTo(0)}
              />
            </Show>
          </PanelRows>
        }
      >
        <PanelRows>
          <PanelRow
            icon={shown() > 0 ? "mdi:blinds-horizontal" : "mdi:blinds-horizontal-closed"}
            name={t("cover.sheet.tilt")}
            state={formatNumber(shown() / 100, { style: "percent" })}
            tone="var(--tone-info)"
            on={shown() > 0}
            slide={{
              value: shown(),
              onChange: setShown,
              onCommit: (v) => fire(slats.run(v)),
            }}
            onTap={() => tiltTo((tilt() ?? 0) > 0 ? 0 : 100)}
          />
        </PanelRows>
      </Show>
    </PanelSection>
  );
}
