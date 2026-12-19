import { describe, expect, it } from "bun:test";
import type { EntityView } from "@glasshome/widget-sdk";
import {
  getCoverCapabilities,
  getCoverMovement,
  getCoverPosition,
  getCoverTiltPosition,
  coverTap,
  isCoverFullyClosed,
  isCoverFullyOpen,
  isCoverOpen,
} from "./cover-entity";

function makeCover(overrides: {
  state?: string | null;
  can?: EntityView<"cover">["can"];
  range?: EntityView<"cover">["range"];
  position?: number;
  tilt?: number;
}): EntityView {
  const state = overrides.state === undefined ? "closed" : overrides.state;
  return {
    id: "cover.test",
    kind: "cover",
    state,
    reach: "online",
    on: state !== null && state !== "closed",
    lastChanged: new Date(0),
    lastUpdated: new Date(0),
    name: "Test Cover",
    friendlyName: "Test Cover",
    areaId: null,
    deviceId: null,
    icon: null,
    deviceClass: null,
    unitOfMeasurement: null,
    labels: [],
    aliases: [],
    can: overrides.can ?? {},
    options: {},
    range: overrides.range ?? {},
    ...(overrides.position === undefined ? {} : { position: overrides.position }),
    ...(overrides.tilt === undefined ? {} : { tilt: overrides.tilt }),
  } as EntityView;
}

const EVERY = { open: true, stop: true, position: true, tilt: true };
const GARAGE = { open: true, stop: true, position: false, tilt: false };

describe("getCoverCapabilities", () => {
  it("reads every command the cover takes", () => {
    const caps = getCoverCapabilities(makeCover({ can: EVERY }));
    expect(caps).toEqual({
      canOpen: true,
      canClose: true,
      canStop: true,
      canSetPosition: true,
      canOpenTilt: true,
      canCloseTilt: true,
      canSetTiltPosition: true,
    });
  });

  it("garage door: open/close/stop without position", () => {
    const caps = getCoverCapabilities(makeCover({ can: GARAGE }));
    expect(caps.canOpen).toBe(true);
    expect(caps.canClose).toBe(true);
    expect(caps.canStop).toBe(true);
    expect(caps.canSetPosition).toBe(false);
  });

  it("slats that only open and close take the open and close rows, no position", () => {
    const caps = getCoverCapabilities(
      makeCover({
        can: { open: true, tilt: true },
        range: { tilt: { min: 0, max: 100, step: 100 } },
      }),
    );
    expect([caps.canOpenTilt, caps.canCloseTilt, caps.canSetTiltPosition]).toEqual([
      true,
      true,
      false,
    ]);
  });

  it("falls back to open/close when features are missing", () => {
    const caps = getCoverCapabilities(makeCover({}));
    expect(caps.canOpen).toBe(true);
    expect(caps.canClose).toBe(true);
    expect(caps.canSetPosition).toBe(false);
  });

  it("falls back to open/close for undefined entity", () => {
    const caps = getCoverCapabilities(undefined);
    expect(caps.canOpen).toBe(true);
    expect(caps.canClose).toBe(true);
  });
});

describe("getCoverPosition", () => {
  it("returns numeric current_position", () => {
    expect(getCoverPosition(makeCover({ position: 47 }))).toBe(47);
  });

  it("returns null when position is not reported", () => {
    expect(getCoverPosition(makeCover({}))).toBeNull();
    expect(getCoverPosition(undefined)).toBeNull();
  });
});

describe("getCoverTiltPosition", () => {
  it("returns numeric current_tilt_position", () => {
    expect(getCoverTiltPosition(makeCover({ tilt: 30 }))).toBe(30);
  });

  it("returns null when tilt is not reported", () => {
    expect(getCoverTiltPosition(makeCover({}))).toBeNull();
  });
});

describe("isCoverOpen", () => {
  it("position-less garage door reporting state open is open", () => {
    const garage = makeCover({ state: "open", can: GARAGE });
    expect(isCoverOpen(garage)).toBe(true);
  });

  it("closed, or with no reading, is not open", () => {
    expect(isCoverOpen(makeCover({ state: "closed" }))).toBe(false);
    expect(isCoverOpen(makeCover({ state: null }))).toBe(false);
  });

  it("moving states count as open", () => {
    expect(isCoverOpen(makeCover({ state: "opening" }))).toBe(true);
  });
});

describe("isCoverFullyOpen / isCoverFullyClosed", () => {
  it("reads the position when the cover reports one", () => {
    const half = makeCover({ state: "open", position: 40 });
    expect(isCoverFullyOpen(half)).toBe(false);
    expect(isCoverFullyClosed(half)).toBe(false);
    expect(isCoverFullyOpen(makeCover({ state: "open", position: 100 }))).toBe(true);
    expect(isCoverFullyClosed(makeCover({ state: "closed", position: 0 }))).toBe(true);
  });

  it("falls back to the state for position-less covers", () => {
    expect(isCoverFullyOpen(makeCover({ state: "open" }))).toBe(true);
    expect(isCoverFullyClosed(makeCover({ state: "closed" }))).toBe(true);
    expect(isCoverFullyOpen(makeCover({ state: "opening" }))).toBe(false);
  });
});

describe("getCoverMovement", () => {
  it("names the movement of any moving member", () => {
    expect(
      getCoverMovement([makeCover({ state: "closed" }), makeCover({ state: "opening" })]),
    ).toBe("opening");
    expect(getCoverMovement([makeCover({ state: "closing" })])).toBe("closing");
    expect(getCoverMovement([makeCover({ state: "open" })])).toBeNull();
  });
});

describe("coverTap", () => {
  const stops = { stop: true };
  it("a tap on a still cover that can stop opens or closes it", () => {
    expect(coverTap([makeCover({ state: "closed", can: stops })])).toBe("open");
    expect(coverTap([makeCover({ state: "open", can: stops })])).toBe("close");
  });

  it("a tap on a moving cover that can stop stops it", () => {
    expect(coverTap([makeCover({ state: "opening", can: stops })])).toBe("stop");
    expect(coverTap([makeCover({ state: "closing" })])).toBe("close");
  });

  it("a group moves together, towards closed while any is open", () => {
    const group = [makeCover({ state: "opening", can: stops }), makeCover({ state: "closed" })];
    expect(coverTap(group)).toBe("close");
  });
});
