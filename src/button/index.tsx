import {
  buildDebugData,
  defineWidget,
  field,
  Icon,
  useEntities,
  useEntityCommand,
  useTranslation,
  useWidgetEntityGroup,
  Widget,
  type WidgetDebugData,
  type WidgetProps,
} from "@glasshome/widget-sdk";
import { createMemo, Show } from "solid-js";
import { fire } from "../common/command";
import { buttonLines } from "./words";
import en from "./locales/en.json";

const settings = {
  title: field.title(),
  entityIds: field.entities("button"),
};

function ButtonWidget(props: WidgetProps<typeof settings>) {
  const tools = useTranslation();
  const { t } = tools;

  const entities = useEntities(() => props.config.entityIds);

  const { emptyState, hasEntities } = useWidgetEntityGroup({
    entities,
    aggregationMode: () => "none",
    emptyStateConfig: {
      icon: <Icon icon="mdi:gesture-tap-button" width={32} />,
      title: t("button.empty.title"),
      message: t("button.empty.message"),
    },
  });

  const pressing = useEntityCommand(entities, "press");
  const isLoading = pressing.busy;
  const handleTap = () => {
    if (isLoading()) return;
    fire(pressing.run());
  };

  const name = () =>
    props.config.title ||
    entities()
      .map((e) => e.friendlyName)
      .join(", ") ||
    t("button.name");
  const lines = () => buttonLines(tools, entities()[0]?.state ?? undefined);

  const debugData = createMemo<WidgetDebugData | undefined>(() => {
    const ents = entities();
    if (ents.length === 0) return undefined;
    return buildDebugData(props.config as unknown as Record<string, unknown>, ents);
  });

  return (
    <Widget
      debug={debugData()}
      tap={handleTap}
      tone="accent"
      loading={isLoading()}
      emptyState={emptyState()}
    >
      <Show when={hasEntities()}>
        <Widget.Content>
          <Widget.Glyph icon="mdi:gesture-tap-button" />
          <Widget.Head
            icon="mdi:gesture-tap-button"
            eyebrow={t("button.name")}
            name={name()}
            homeName={name() !== t("button.name")}
            count={entities().length}
          />
          <Widget.Hero value={lines().value} sub={lines().sub} />
          <Widget.Controls>
            <Widget.Action icon="mdi:gesture-tap" run={() => pressing.run()}>
              {t("button.action.press")}
            </Widget.Action>
          </Widget.Controls>
        </Widget.Content>
      </Show>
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
    examples: [
      {
        label: "Single button",
        size: { w: 1, h: 1 },
        config: { title: "Restart", entityIds: ["button.restart_home_assistant"] },
      },
      {
        label: "Button group",
        size: { w: 2, h: 1 },
        config: {
          title: "Maintenance",
          entityIds: ["button.restart_home_assistant", "button.update_firmware"],
        },
      },
    ],
  },
  settings,
  component: ButtonWidget,
});
