import {
  defineWidget,
  field,
  useEntities,
  useEntityCommand,
  useTranslation,
  Widget,
  type WidgetProps,
} from "@glasshome/widget-sdk";
import { For, Show } from "solid-js";
import "./scene.css";
import { fire } from "../common/command";
import { sceneEyebrow } from "./words";
import en from "./locales/en.json";

const settings = {
  title: field.title(),
  entityIds: field.entities("scene"),
};

function SceneWidget(props: WidgetProps<typeof settings>) {
  const tools = useTranslation();
  const { t } = tools;

  const entities = useEntities(() => props.config.entityIds);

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

  return (
    <Widget empty={entities().length === 0} tap={handleTap} tone="accent" loading={isLoading()}>
      <Show when={entities().length > 0}>
        <Widget.Head eyebrow={eyebrow()} name={name()} homeName={name() !== t("scene.name.many")} />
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
      </Show>
    </Widget>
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
