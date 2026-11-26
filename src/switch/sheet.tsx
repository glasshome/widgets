import {
  type EntityView,
  PanelEntityRow,
  PanelRows,
  PanelSection,
  useTranslation,
} from "@glasshome/widget-sdk";
import { Index } from "solid-js";

/** What a switch group's tile cannot show: each switch in it. */
export function SwitchSheet(props: { entities: EntityView[]; name: string }) {
  const { t } = useTranslation();
  return (
    <PanelSection label={t("switch.sheet.switches")}>
      <PanelRows>
        <Index each={props.entities}>
          {(e) => <PanelEntityRow entityId={e().id} within={props.name} />}
        </Index>
      </PanelRows>
    </PanelSection>
  );
}
