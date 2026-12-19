import { type ImagePresetSource, useWidget } from "@glasshome/widget-sdk";
import bathroomThumb from "./assets/room-bathroom-thumb.webp";
import bedroomThumb from "./assets/room-bedroom-thumb.webp";
import diningThumb from "./assets/room-dining-thumb.webp";
import garageThumb from "./assets/room-garage-thumb.webp";
import gardenThumb from "./assets/room-garden-thumb.webp";
import hallwayThumb from "./assets/room-hallway-thumb.webp";
import kidsThumb from "./assets/room-kids-thumb.webp";
import kitchenThumb from "./assets/room-kitchen-thumb.webp";
import livingThumb from "./assets/room-living-thumb.webp";
import officeThumb from "./assets/room-office-thumb.webp";
import { standIn } from "./stand-in";

export type RoomKind =
  | "living"
  | "bedroom"
  | "kitchen"
  | "dining"
  | "bathroom"
  | "office"
  | "hallway"
  | "kids"
  | "garage"
  | "garden";

interface Room {
  label: string;
  icon: string;
  thumb: string;
}

export interface RoomPhotos {
  day: string;
  dayOn?: string;
  nightOff?: string;
  nightOn?: string;
  dayClosed?: string;
  nightClosedOff?: string;
  nightClosedOn?: string;
  dayDoorOpen?: string;
  dayDoorOpenOn?: string;
  nightDoorOpenOff?: string;
  nightDoorOpenOn?: string;
}

const ROOMS: Record<RoomKind, Room> = {
  living: {
    // ui-text-ok: schema label the manifest derives
    label: "Living room",
    icon: "mdi:sofa",
    thumb: livingThumb,
  },
  bedroom: {
    // ui-text-ok: schema label the manifest derives
    label: "Bedroom",
    icon: "mdi:bed",
    thumb: bedroomThumb,
  },
  kitchen: {
    // ui-text-ok: schema label the manifest derives
    label: "Kitchen",
    icon: "mdi:stove",
    thumb: kitchenThumb,
  },
  dining: {
    // ui-text-ok: schema label the manifest derives
    label: "Dining room",
    icon: "mdi:table-chair",
    thumb: diningThumb,
  },
  bathroom: {
    // ui-text-ok: schema label the manifest derives
    label: "Bathroom",
    icon: "mdi:shower",
    thumb: bathroomThumb,
  },
  office: {
    // ui-text-ok: schema label the manifest derives
    label: "Office",
    icon: "mdi:desk",
    thumb: officeThumb,
  },
  hallway: {
    // ui-text-ok: schema label the manifest derives
    label: "Hallway",
    icon: "mdi:door",
    thumb: hallwayThumb,
  },
  kids: {
    // ui-text-ok: schema label the manifest derives
    label: "Kids room",
    icon: "mdi:teddy-bear",
    thumb: kidsThumb,
  },
  garage: {
    // ui-text-ok: schema label the manifest derives
    label: "Garage",
    icon: "mdi:garage",
    thumb: garageThumb,
  },
  garden: {
    // ui-text-ok: schema label the manifest derives
    label: "Garden",
    icon: "mdi:flower",
    thumb: gardenThumb,
  },
};

const ROOM_KINDS = Object.keys(ROOMS) as RoomKind[];

/** The built-in rooms, offered in a widget's photo picker. */
export const ROOM_PRESETS = Object.fromEntries(
  ROOM_KINDS.map((kind) => [
    kind,
    { label: ROOMS[kind].label, src: standIn(`room-${kind}`), thumb: ROOMS[kind].thumb },
  ]),
) as Record<RoomKind, ImagePresetSource>;

export function isRoomKind(key: string | undefined): key is RoomKind {
  return key !== undefined && key in ROOMS;
}

/** The room's photos from area's own files; undefined on a host that serves none. Call while rendering. */
export function roomPhotos(kind: RoomKind | undefined): RoomPhotos | undefined {
  if (!kind) return undefined;
  const widget = useWidget();
  const day = widget.asset(`room-${kind}.webp`);
  if (!day) return undefined;
  return {
    day,
    dayOn: widget.asset(`room-${kind}-day-on.webp`) ?? undefined,
    nightOff: widget.asset(`room-${kind}-night-off.webp`) ?? undefined,
    nightOn: widget.asset(`room-${kind}-night-on.webp`) ?? undefined,
    dayClosed: widget.asset(`room-${kind}-day-closed.webp`) ?? undefined,
    nightClosedOff: widget.asset(`room-${kind}-night-closed-off.webp`) ?? undefined,
    nightClosedOn: widget.asset(`room-${kind}-night-closed-on.webp`) ?? undefined,
    dayDoorOpen: widget.asset(`room-${kind}-day-door-open.webp`) ?? undefined,
    dayDoorOpenOn: widget.asset(`room-${kind}-day-door-open-on.webp`) ?? undefined,
    nightDoorOpenOff: widget.asset(`room-${kind}-night-door-open-off.webp`) ?? undefined,
    nightDoorOpenOn: widget.asset(`room-${kind}-night-door-open-on.webp`) ?? undefined,
  };
}

export function roomIcon(kind: RoomKind | undefined): string {
  return kind ? ROOMS[kind].icon : "mdi:home-floor-1";
}
