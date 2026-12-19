import { Icon, imageSrc, useHome, useTranslation, useWidget, Widget } from "@glasshome/widget-sdk";
import { createMemo, For, Show } from "solid-js";
import { type JSX } from "@solidjs/web";
import { FadePhoto } from "../common/art/fade-photo";
import { isRoomKind, type RoomPhotos, roomIcon, roomPhotos } from "../common/art/room";
import "./area-content.css";
import type { AreaMetrics, EntityGroups } from "./utils";
import {
  type AreaAction,
  buildPills,
  humidityText,
  occupancy,
  type Pill,
  temperatureText,
} from "./words";

interface AreaContentProps {
  metrics: AreaMetrics;
  groups: EntityGroups;
  areaIcon: string | null | undefined;
  picture: string | null | undefined;
  image?: string;
  onAction: (action: AreaAction) => void;
  onMore: () => void;
}

const PRESET_PREFIX = "preset:";

function builtInRoom(image: string | undefined) {
  const room = image?.startsWith(PRESET_PREFIX) ? image.slice(PRESET_PREFIX.length) : undefined;
  return isRoomKind(room) ? room : undefined;
}

export type RoomScene = "day" | "day-on" | "night-off" | "night-on";

/** A state of the room that has its own photos: curtains drawn, or the garage door raised. */
export type RoomLook = "shut" | "door-open";

function useRoomScene(
  source: () => {
    image?: string;
    picture: string | null | undefined;
    lightsOn: number;
    look: RoomLook | undefined;
  },
) {
  const home = useHome();
  const daylight = () => home().daylight;
  const photos = (): RoomPhotos | undefined => {
    const { image, picture } = source();
    const room = builtInRoom(image);
    if (room) return roomPhotos(room);
    const own = imageSrc(image) ?? picture ?? undefined;
    return own ? { day: own } : undefined;
  };
  const scene = (): RoomScene => {
    const p = photos();
    const { look, lightsOn } = source();
    if (daylight().phase !== "night" || !p?.nightOff || !p.nightOn)
      return p && lightsOn > 0 && exactPhoto(p, "day-on", look) ? "day-on" : "day";
    return lightsOn > 0 ? "night-on" : "night-off";
  };
  const shown = () => {
    const p = photos();
    if (!p) return undefined;
    return photoFor(p, scene(), source().look) ?? p.day;
  };
  const dimmed = () => {
    const p = photos();
    return source().look === "shut" && p !== undefined && !photoFor(p, scene(), "shut", true);
  };
  return { photos, scene, shown, dimmed };
}

type PhotoKey = keyof RoomPhotos;

const OPEN_PHOTO: Record<RoomScene, PhotoKey> = {
  day: "day",
  "day-on": "dayOn",
  "night-off": "nightOff",
  "night-on": "nightOn",
};
const LOOK_PHOTO: Record<RoomLook, Record<RoomScene, PhotoKey | undefined>> = {
  shut: {
    day: "dayClosed",
    "day-on": undefined,
    "night-off": "nightClosedOff",
    "night-on": "nightClosedOn",
  },
  "door-open": {
    day: "dayDoorOpen",
    "day-on": "dayDoorOpenOn",
    "night-off": "nightDoorOpenOff",
    "night-on": "nightDoorOpenOn",
  },
};

function read(photos: RoomPhotos, key: PhotoKey | undefined) {
  return key ? photos[key] : undefined;
}

/** The photo made for exactly this scene and look, if any. */
function exactPhoto(photos: RoomPhotos, scene: RoomScene, look: RoomLook | undefined) {
  return read(photos, look ? LOOK_PHOTO[look][scene] : OPEN_PHOTO[scene]);
}

/** The photo a scene shows, the look's own when the room has one. */
function photoFor(
  photos: RoomPhotos,
  scene: RoomScene,
  look: RoomLook | undefined,
  onlyLook = false,
) {
  const own = look ? read(photos, LOOK_PHOTO[look][scene]) : undefined;
  return onlyLook ? own : (own ?? read(photos, OPEN_PHOTO[scene]));
}

/** The room's photos; the night pair loads together when night first comes, so a light switched on fades. */
export function RoomBackdrop(props: {
  photos: RoomPhotos;
  scene: RoomScene;
  warmth: number;
  look?: RoomLook;
}) {
  const shownKey = () => {
    const own = photoFor(props.photos, props.scene, props.look, true);
    return own && props.look ? LOOK_PHOTO[props.look][props.scene] : OPEN_PHOTO[props.scene];
  };
  const night = () => props.scene === "night-off" || props.scene === "night-on";
  return (
    <>
      <img src={props.photos.day} alt="" />
      <FadePhoto
        src={props.photos.dayOn}
        load={!props.look && props.scene === "day-on"}
        visible={shownKey() === "dayOn"}
        class="area-night"
      />
      <FadePhoto
        src={props.photos.dayDoorOpenOn}
        load={props.look === "door-open" && props.scene === "day-on"}
        visible={shownKey() === "dayDoorOpenOn"}
        class="area-night"
      />
      <FadePhoto
        src={props.photos.dayClosed}
        load={props.look === "shut"}
        visible={shownKey() === "dayClosed"}
        class="area-night"
      />
      <FadePhoto
        src={props.photos.dayDoorOpen}
        load={props.look === "door-open"}
        visible={shownKey() === "dayDoorOpen"}
        class="area-night"
      />
      <FadePhoto
        src={props.photos.nightOff}
        load={night()}
        visible={shownKey() === "nightOff"}
        class="area-night"
      />
      <FadePhoto
        src={props.photos.nightOn}
        load={night()}
        visible={shownKey() === "nightOn"}
        class="area-night"
      />
      <FadePhoto
        src={props.photos.nightClosedOff}
        load={props.look === "shut" && night()}
        visible={shownKey() === "nightClosedOff"}
        class="area-night"
      />
      <FadePhoto
        src={props.photos.nightClosedOn}
        load={props.look === "shut" && night()}
        visible={shownKey() === "nightClosedOn"}
        class="area-night"
      />
      <FadePhoto
        src={props.photos.nightDoorOpenOff}
        load={props.look === "door-open" && night()}
        visible={shownKey() === "nightDoorOpenOff"}
        class="area-night"
      />
      <FadePhoto
        src={props.photos.nightDoorOpenOn}
        load={props.look === "door-open" && night()}
        visible={shownKey() === "nightDoorOpenOn"}
        class="area-night"
      />
      <div
        class="area-light"
        style={{ "--area-light": props.scene === "day" ? props.warmth / 42 : 0 }}
      />
    </>
  );
}

export function AreaContent(props: AreaContentProps) {
  const tools = useTranslation();
  const widget = useWidget();
  const m = () => props.metrics;
  const look = (): RoomLook | undefined =>
    m().garageDoorOpen ? "door-open" : m().coversShut ? "shut" : undefined;
  const { photos, scene, shown, dimmed } = useRoomScene(() => ({
    image: props.image,
    picture: props.picture,
    lightsOn: m().lightsOn,
    look: look(),
  }));
  const pills = createMemo(() => buildPills(tools, m(), props.groups));

  const chipWidth = (p: Pill) => 46 + p.short.length * 7.6 + 6;
  const visiblePills = () => {
    let room = widget.size().width - 2 * 16 - 50;
    const out: Pill[] = [];
    for (const p of pills()) {
      room -= chipWidth(p);
      if (room < 0) break;
      out.push(p);
    }
    return out;
  };
  const presence = createMemo(() => occupancy(tools, m()));
  const temperature = createMemo(() => temperatureText(tools, m()));
  const humidity = createMemo(() => {
    const h = m().humidity;
    return h === null ? undefined : Math.round(h);
  });
  // Built once: a sensor tick updates its text, never swaps its nodes.
  const summary: JSX.Element = (
    <>
      {presence()}
      <Show when={temperature()}>
        {presence() ? " · " : ""}
        {temperature()}
      </Show>
      <Show when={humidity() !== undefined}>
        {presence() || temperature() ? " · " : ""}
        <span class="area-humidity">
          <Icon icon="mdi:water-percent" width={14} />
          {humidityText(tools, humidity() ?? 0)}
          <span class="sr-only"> {tools.t("humidity")}</span>
        </span>
      </Show>
    </>
  );
  const hasSummary = () =>
    presence() !== undefined || temperature() !== undefined || humidity() !== undefined;
  const warmth = () => (m().lightsTotal === 0 ? 0 : 12 + (m().lightsOn / m().lightsTotal) * 30);

  return (
    <>
      <Widget.Backdrop src={shown()}>
        <Show
          when={photos()}
          fallback={<div class="area-ambient" style={{ "--area-warmth": `${warmth()}%` }} />}
        >
          {(p) => <RoomBackdrop photos={p()} scene={scene()} warmth={warmth()} look={look()} />}
        </Show>
        <div class="area-shade" data-shut={dimmed() ? "true" : undefined} />
      </Widget.Backdrop>
      <Widget.Head
        icon={props.areaIcon ?? roomIcon(builtInRoom(props.image))}
        active={m().lightsOn > 0}
        eyebrow={hasSummary() ? summary : undefined}
        aside={
          <Show when={m().alertCount > 0}>
            <Widget.Chip icon="mdi:alert-circle" tone="var(--destructive)">
              {tools.t("alert")}
            </Widget.Chip>
          </Show>
        }
      />
      <Widget.Controls>
        {/* By position: a tick rebuilds every pill object, and For would remount them all. */}
        <For keyed={false} each={visiblePills()}>
          {(pill) => (
            <Widget.Action
              icon={pill().icon}
              active={pill().on}
              aria-label={tools.t("pill.aria", { label: pill().label, state: pill().state })}
              run={() => props.onAction(pill().action)}
            >
              {pill().short}
            </Widget.Action>
          )}
        </For>
        <Widget.Action
          icon="mdi:chevron-right"
          aria-label={tools.t("more")}
          run={() => props.onMore()}
        />
      </Widget.Controls>
    </>
  );
}
