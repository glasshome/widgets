import {
  type EntityView,
  PanelEntityRow,
  PanelRows,
  PanelSection,
  useTranslation,
} from "@glasshome/widget-sdk";
import { For } from "solid-js";

/** What a switch group's tile cannot show: each switch in it. */
export function SwitchSheet(props: { entities: readonly EntityView[]; name: string }) {
  const { t } = useTranslation();
  return (
    <PanelSection label={t("switch.sheet.switches")}>
      <PanelRows>
        <For keyed={false} each={props.entities}>
          {(e) => <PanelEntityRow entityId={e().id} within={props.name} />}
        </For>
      </PanelRows>
    </PanelSection>
  );
}
