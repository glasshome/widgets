import {
  buildDebugData,
  defineWidget,
  field,
  Icon,
  useEntities,
  useEntityCommand,
  useTranslation,
  useWidget,
  useWidgetDialog,
  useWidgetEntityGroup,
  Widget,
  type WidgetDebugData,
  WidgetDialog,
  type WidgetProps,
} from "@glasshome/widget-sdk";
import { createMemo, For, Show } from "solid-js";
import "./scene.css";
import { widgetDialogProps } from "../common";
import { fire } from "../common/command";
import { sceneEyebrow } from "./words";
import en from "./locales/en.json";

const settings = {
  title: field.title(),
  entityIds: field.entities("scene"),
};

function SceneWidget(props: WidgetProps<typeof settings>) {
  const widget = useWidget();
  const tools = useTranslation();
  const { t } = tools;
  const { setShowDialog, dialogProps } = useWidgetDialog();

  const entities = useEntities(() => props.config.entityIds);

  const { emptyState, hasEntities } = useWidgetEntityGroup({
    entities,
    aggregationMode: () => "none",
    emptyStateConfig: {
      icon: <Icon icon="mdi:palette" width={32} />,
      title: t("scene.empty.title"),
      message: t("scene.empty.message"),
    },
  });

  const press = useEntityCommand(entities, "press");
  const isLoading = press.busy;
  const handleTap = () => {
    if (isLoading()) return;
    fire(press.run());
  };

  const name = () =>
    props.config.title ||
    (entities().length === 1 ? entities()[0]?.friendlyName : undefined) ||
    t("scene.name.many");
  const eyebrow = () =>
    sceneEyebrow(tools, { states: entities().flatMap((e) => e.state ?? []), name: name() });

  const debugData = createMemo<WidgetDebugData | undefined>(() => {
    const ents = entities();
    if (ents.length === 0) return undefined;
    return buildDebugData(props.config as unknown as Record<string, unknown>, ents);
  });

  return (
    <>
      <Widget tap={handleTap} tone="accent" loading={isLoading()} emptyState={emptyState()}>
        <Show when={hasEntities()}>
          <Widget.Content>
            <Widget.Glyph icon="mdi:palette" />
            <Widget.Head
              icon="mdi:palette"
              eyebrow={eyebrow()}
              name={name()}
              homeName={name() !== t("scene.name.many")}
            />
            <div class="scene-chips">
              <For keyed={false} each={entities()}>
                {(e) => {
                  const one = useEntityCommand(() => e().id, "press");
                  return (
                    <Widget.Action icon="mdi:play" class="scene-chip" run={() => one.run()}>
                      {entities().length > 1 ? e().friendlyName : t("scene.action.activate")}
                    </Widget.Action>
                  );
                }}
              </For>
            </div>
          </Widget.Content>
        </Show>
      </Widget>
      <WidgetDialog
        {...widgetDialogProps}
        {...dialogProps}
        title={t("scene.name.one")}
        maxWidth="lg"
        configSchema={settings}
        config={props.config}
        onConfigSave={(config) => {
          widget.updateConfig(config);
          setShowDialog(false);
        }}
        debugData={debugData()}
      />
    </>
  );
}

export default defineWidget({
  messages: en,
  manifest: {
    name: "Scene",
    description: "Activate a scene",
    icon: "mdi:palette",
    minSize: { w: 1, h: 1 },
    maxSize: { w: 8, h: 8 },
    examples: [
      {
        label: "One scene",
        size: {
          w: 1,
          h: 1,
        },
        config: {
          entityIds: ["scene.movie_night"],
          title: "Movie Night",
        },
      },
      {
        label: "Scenes",
        size: {
          w: 2,
          h: 2,
        },
        config: {
          entityIds: ["scene.movie_night", "scene.good_morning"],
          title: "Scenes",
        },
      },
      {
        label: "Wide",
        size: {
          w: 4,
          h: 1,
        },
        config: {
          entityIds: ["scene.movie_night", "scene.good_morning"],
          title: "Scenes",
        },
      },
    ],
  },
  settings,
  component: SceneWidget,
});
