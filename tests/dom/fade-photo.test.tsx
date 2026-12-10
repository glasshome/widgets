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
