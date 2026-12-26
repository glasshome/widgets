import { defineWidget, field, Widget, type WidgetProps } from "@glasshome/widget-sdk";
import { dropTitle } from "../common/drop-title";
import { ART } from "./art";
import { Face } from "./face";
import "./look.css";
import "./sizes.css";
import { usePlayer } from "./player";
import { Scene } from "./scene";
import { MediaPlayerSheet, mediaHasExtras } from "./sheet";

const settings = {
  entityIds: field.entity("media_player"),
  art: field.choice(["device", "speaker", "smart", "soundbar", "tv", "receiver"], {
    title: "Player picture",
    default: "device",
    labels: {
      device: "Automatic",
      speaker: "Speaker",
      smart: "Smart speaker",
      soundbar: "Soundbar",
      tv: "TV",
      receiver: "Stereo receiver",
    },
    icons: {
      device: "mdi:home-assistant",
      speaker: ART.speaker.icon,
      smart: ART.smart.icon,
      soundbar: ART.soundbar.icon,
      tv: ART.tv.icon,
      receiver: ART.receiver.icon,
    },
  }),
};

function MediaPlayerWidget(props: WidgetProps<typeof settings>) {
  const player = usePlayer(
    () => props.config.entityIds[0] ?? "",
    () => props.config.art,
  );
  return (
    <Widget
      class={player.screen() ? "mp mp-tv" : "mp"}
      tone={player.volume.slide() ? "accent" : undefined}
      tap={player.tap()}
      slide={player.volume.slide()}
      slideFill={false}
      sheet={
        mediaHasExtras(player.entity()) ? () => <MediaPlayerSheet player={player} /> : undefined
      }
    >
      <Scene player={player} />
      <Face player={player} />
    </Widget>
  );
}

export default defineWidget({
  manifest: {
    description: "What is playing, with play, pause, skip, and volume",
    icon: "mdi:music",
    // The speakers it links with, beside the one a setting names.
    capabilities: [{ domain: "media_player", access: "control" }],
    minSize: { w: 2, h: 1 },
    maxSize: { w: 8, h: 8 },
    examples: [
      {
        label: "Playing",
        size: { w: 3, h: 3 },
        config: { entityIds: ["media_player.living_room_speaker"], art: "device" },
      },
      {
        label: "Wide",
        size: { w: 4, h: 2 },
        config: { entityIds: ["media_player.living_room_speaker"], art: "device" },
      },
      {
        label: "Large",
        size: { w: 4, h: 4 },
        config: { entityIds: ["media_player.living_room_speaker"], art: "device" },
      },
    ],
  },
  settings,
  migrate: { 2: dropTitle },
  component: MediaPlayerWidget,
});
