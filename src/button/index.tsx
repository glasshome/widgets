import {
  defineWidget,
  field,
  useEntities,
  useEntityCommand,
  useTranslation,
  Widget,
  type WidgetProps,
} from "@glasshome/widget-sdk";
import { fire } from "../common/command";
import { buttonLines } from "./words";
import { dropTitle } from "../common/drop-title";
import en from "./locales/en.json";

const settings = {
  entityIds: field.entities("button"),
};

function ButtonWidget(props: WidgetProps<typeof settings>) {
  const tools = useTranslation();
  const { t } = tools;

  const entities = useEntities(() => props.config.entityIds);

  const pressing = useEntityCommand(entities, "press");
  const isLoading = pressing.busy;
  const handleTap = () => {
    if (isLoading()) return;
    fire(pressing.run());
  };

  const lines = () => buttonLines(tools, entities()[0]?.state ?? undefined);

  return (
    <Widget tap={handleTap} tone="accent" loading={isLoading()}>
      <Widget.Head eyebrow={t("button.name")} count={entities().length} />
      <Widget.Hero value={lines().value} sub={lines().sub} />
      <Widget.Controls>
        <Widget.Action icon="mdi:gesture-tap" run={() => pressing.run()}>
          {t("button.action.press")}
        </Widget.Action>
      </Widget.Controls>
    </Widget>
  );
}

export default defineWidget({
  messages: en,
  manifest: {
    name: "Button",
    description: "Press a button entity",
    icon: "mdi:gesture-tap-button",
    minSize: { w: 1, h: 1 },
    maxSize: { w: 8, h: 8 },
    defaultSize: { w: 1, h: 1 },
    capabilities: [{ domain: "button", access: "control" }],
    examples: [
      {
        label: "Single button",
        size: { w: 1, h: 1 },
        config: { entityIds: ["button.restart_home_assistant"] },
      },
      {
        label: "Button group",
        size: { w: 2, h: 1 },
        config: {
          entityIds: ["button.restart_home_assistant", "button.update_firmware"],
        },
      },
    ],
  },
  settings,
  migrate: { 2: dropTitle },
  component: ButtonWidget,
});
