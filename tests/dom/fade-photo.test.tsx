import { render } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { describe, expect, test } from "vitest";
import { type RoomScene, RoomBackdrop } from "../../src/area/area-content";
import { FadePhoto } from "../../src/common/art/fade-photo";

const PHOTOS = { day: "day.webp", nightOff: "night-off.webp", nightOn: "night-on.webp" };

const sources = (root: HTMLElement) =>
  [...root.querySelectorAll("img")].map((img) => img.getAttribute("src"));

describe("RoomBackdrop", () => {
  test("by day it names only the day photo, so a dashboard opened at noon loads one per room", () => {
    const view = render(() => <RoomBackdrop photos={PHOTOS} scene="day" warmth={0} />);
    expect(sources(view.container)).toEqual(["day.webp"]);
  });

  test("night brings both night photos, which stay after morning so the scenes fade", () => {
    const [scene, setScene] = createSignal<RoomScene>("day");
    const view = render(() => <RoomBackdrop photos={PHOTOS} scene={scene()} warmth={0} />);
    setScene("night-off");
    flush();
    expect(sources(view.container)).toEqual(["day.webp", "night-off.webp", "night-on.webp"]);
    const shown = () =>
      [...view.container.querySelectorAll("img[data-visible]")].map((img) =>
        img.getAttribute("src"),
      );
    expect(shown()).toEqual(["night-off.webp"]);
    setScene("night-on");
    flush();
    expect(shown()).toEqual(["night-on.webp"]);
    setScene("day");
    flush();
    expect(sources(view.container)).toEqual(["day.webp", "night-off.webp", "night-on.webp"]);
    expect(shown()).toEqual([]);
  });
});

describe("RoomBackdrop with the covers shut", () => {
  const SHUT = { ...PHOTOS, dayClosed: "day-closed.webp", nightClosedOff: "n-c-off.webp" };
  const shown = (root: HTMLElement) =>
    [...root.querySelectorAll("img[data-visible]")].map((img) => img.getAttribute("src"));

  test("by day it loads the closed photo only once the covers shut", () => {
    const [look, setLook] = createSignal<"shut" | undefined>(undefined);
    const view = render(() => <RoomBackdrop photos={SHUT} scene="day" warmth={0} look={look()} />);
    expect(sources(view.container)).toEqual(["day.webp"]);
    setLook("shut");
    flush();
    expect(sources(view.container)).toEqual(["day.webp", "day-closed.webp"]);
    expect(shown(view.container)).toEqual(["day-closed.webp"]);
    setLook(undefined);
    flush();
    expect(shown(view.container)).toEqual([]);
  });

  test("a scene with no closed photo keeps the open one", () => {
    const view = render(() => (
      <RoomBackdrop photos={SHUT} scene="night-on" warmth={0} look="shut" />
    ));
    expect(shown(view.container)).toEqual(["night-on.webp"]);
  });

  test("at night the closed photo replaces the open one", () => {
    const view = render(() => (
      <RoomBackdrop photos={SHUT} scene="night-off" warmth={0} look="shut" />
    ));
    expect(shown(view.container)).toEqual(["n-c-off.webp"]);
  });
});

describe("RoomBackdrop with the garage door open", () => {
  const OPEN = { ...PHOTOS, dayDoorOpen: "door-day.webp", nightDoorOpenOn: "door-n-on.webp" };
  const shown = (root: HTMLElement) =>
    [...root.querySelectorAll("img[data-visible]")].map((img) => img.getAttribute("src"));

  test("by day the door-open photo shows", () => {
    const view = render(() => (
      <RoomBackdrop photos={OPEN} scene="day" warmth={0} look="door-open" />
    ));
    expect(shown(view.container)).toEqual(["door-day.webp"]);
  });

  test("at night the lights pick the door-open photo", () => {
    const view = render(() => (
      <RoomBackdrop photos={OPEN} scene="night-on" warmth={0} look="door-open" />
    ));
    expect(shown(view.container)).toEqual(["door-n-on.webp"]);
  });

  test("by day with a light on, the lit door-open photo shows", () => {
    const lit = { ...OPEN, dayOn: "day-on.webp", dayDoorOpenOn: "door-day-on.webp" };
    const view = render(() => (
      <RoomBackdrop photos={lit} scene="day-on" warmth={0} look="door-open" />
    ));
    expect(shown(view.container)).toEqual(["door-day-on.webp"]);
  });

  test("by day with a light on and the door closed, the lit photo shows", () => {
    const lit = { ...OPEN, dayOn: "day-on.webp", dayDoorOpenOn: "door-day-on.webp" };
    const view = render(() => <RoomBackdrop photos={lit} scene="day-on" warmth={0} />);
    expect(shown(view.container)).toEqual(["day-on.webp"]);
    expect(sources(view.container)).toEqual(["day.webp", "day-on.webp"]);
  });

  test("a scene with no door-open photo keeps the closed one", () => {
    const view = render(() => (
      <RoomBackdrop photos={OPEN} scene="night-off" warmth={0} look="door-open" />
    ));
    expect(shown(view.container)).toEqual(["night-off.webp"]);
  });
});

describe("FadePhoto", () => {
  test("loads the first time it shows, then stays to fade out", () => {
    const [visible, setVisible] = createSignal(false);
    const view = render(() => <FadePhoto src="dusk.webp" visible={visible()} class="sky-layer" />);
    expect(sources(view.container)).toEqual([]);
    setVisible(true);
    flush();
    expect(view.container.querySelector("img[data-visible]")?.getAttribute("src")).toBe(
      "dusk.webp",
    );
    setVisible(false);
    flush();
    expect(sources(view.container)).toEqual(["dusk.webp"]);
    expect(view.container.querySelector("img[data-visible]")).toBeNull();
  });
});
