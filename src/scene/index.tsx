import {
  defineWidget,
  field,
  useEntities,
  useEntityCommand,
  useTranslation,
  Widget,
  type WidgetProps,
} from "@glasshome/widget-sdk";
import { For } from "solid-js";
import "./scene.css";
import { fire } from "../common/command";
import { sceneEyebrow } from "./words";
import { dropTitle } from "../common/drop-title";

const settings = {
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

  const eyebrow = () => sceneEyebrow(tools, { states: entities().flatMap((e) => e.state ?? []) });

  return (
    <Widget tap={handleTap} tone="accent" loading={isLoading()}>
      <Widget.Head class="scene-head" eyebrow={eyebrow()} />
      <div class="scene-chips">
        <For keyed={false} each={entities()}>
          {(e) => {
            const one = useEntityCommand(() => e().id, "press");
            return (
              <Widget.Action icon="mdi:play" class="scene-chip" run={() => one.run()}>
                {entities().length > 1 ? e().friendlyName : t("action.activate")}
              </Widget.Action>
            );
          }}
        </For>
      </div>
    </Widget>
  );
}

export default defineWidget({
  manifest: {
    description: "Activate a scene",
    icon: "mdi:palette",
    minSize: { w: 1, h: 1 },
    maxSize: { w: 8, h: 8 },
    capabilities: [{ domain: "scene", access: "control" }],
    examples: [
      {
        label: "One scene",
        size: {
          w: 1,
          h: 1,
        },
        config: {
          entityIds: ["scene.movie_night"],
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
        },
      },
    ],
  },
  settings,
  migrate: { 2: dropTitle },
  component: SceneWidget,
});
