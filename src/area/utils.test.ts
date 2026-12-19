import { describe, expect, it } from "bun:test";
import type { EntityView } from "@glasshome/widget-sdk";
import { languageTools } from "@glasshome/widget-sdk/testing/tools";
import { language } from "../../tests/catalog";
import {
  calculateMetrics,
  coverKind,
  doorKind,
  excludeEntities,
  groupEntitiesByDomain,
} from "./utils";

const entity = (id: string) =>
  ({ id, kind: id.split(".")[0], state: "on" }) as unknown as EntityView;

const none = {
  domains: [],
  lights: [],
  switches: [],
  covers: [],
  climate: [],
  sensors: [],
  binarySensors: [],
};

describe("area exclusions", () => {
  const all = [entity("light.a"), entity("light.b"), entity("sensor.t"), entity("switch.s")];

  it("keeps everything when nothing is excluded", () => {
    expect(excludeEntities(all, none)).toEqual(all);
  });

  it("keeps everything for a config saved before exclusions existed", () => {
    expect(excludeEntities(all, undefined)).toEqual(all);
    expect(excludeEntities(all, {})).toEqual(all);
    expect(excludeEntities(all, { lights: ["light.a"] }).map((e) => e.id)).toEqual([
      "light.b",
      "sensor.t",
      "switch.s",
    ]);
  });

  it("drops listed entities and whole hidden domains", () => {
    const left = excludeEntities(all, { ...none, lights: ["light.a"], domains: ["sensor"] });
    expect(left.map((e) => e.id)).toEqual(["light.b", "switch.s"]);
  });
});

const tools = languageTools(language("area", "en"));
const many = (kind: { key: string }) => tools.t(kind.key, { count: 2 });
const one = (kind: { key: string }) => tools.t(kind.key, { count: 1 });

const cover = (id: string, deviceClass?: string) =>
  ({ id, kind: "cover", state: "closed", deviceClass }) as unknown as EntityView;

describe("area covers", () => {
  it("keeps garage doors, gates and doors out of the window coverings", () => {
    const g = groupEntitiesByDomain([
      cover("cover.garage", "garage"),
      cover("cover.gate", "gate"),
      cover("cover.blind", "blind"),
      cover("cover.plain"),
    ]);
    expect(g.doors.map((e) => e.id)).toEqual(["cover.garage", "cover.gate"]);
    expect(g.covers.map((e) => e.id)).toEqual(["cover.blind", "cover.plain"]);
  });

  it("names coverings by their shared kind, and blinds when mixed", () => {
    expect(many(coverKind([cover("a", "curtain"), cover("b", "curtain")]))).toBe("Curtains");
    expect(many(coverKind([cover("a", "curtain"), cover("b", "shade")]))).toBe("Blinds");
    expect(one(doorKind([cover("a", "garage")]))).toBe("Garage door");
  });
});

describe("area covers shut", () => {
  const withState = (id: string, state: string | null, deviceClass?: string) =>
    ({ id, kind: "cover", state, deviceClass }) as unknown as EntityView;
  const shut = (...covers: EntityView[]) =>
    calculateMetrics(groupEntitiesByDomain(covers)).coversShut;

  it("is shut only when every blind is closed", () => {
    expect(shut(withState("a", "closed"), withState("b", "closed"))).toBe(true);
    expect(shut(withState("a", "closed"), withState("b", "open"))).toBe(false);
    expect(shut(withState("a", "closed"), withState("b", "opening"))).toBe(false);
  });

  it("is not shut with no covers, or when none is reachable", () => {
    expect(shut()).toBe(false);
    expect(shut(withState("a", null))).toBe(false);
  });

  it("ignores an unreachable blind beside closed ones", () => {
    expect(shut(withState("a", "closed"), withState("b", null))).toBe(true);
  });

  it("leaves awnings, windows and doors out of it", () => {
    expect(shut(withState("a", "closed", "awning"))).toBe(false);
    expect(shut(withState("a", "closed", "window"))).toBe(false);
    expect(shut(withState("a", "closed", "garage"))).toBe(false);
    expect(shut(withState("a", "closed", "curtain"), withState("b", "open", "awning"))).toBe(true);
  });
});

describe("calculateMetrics garageDoorOpen", () => {
  const withState = (id: string, state: string | null, deviceClass?: string) =>
    ({ id, kind: "cover", state, deviceClass }) as unknown as EntityView;
  const open = (...covers: EntityView[]) =>
    calculateMetrics(groupEntitiesByDomain(covers)).garageDoorOpen;

  it("is open when a garage door is open", () => {
    expect(open(withState("a", "open", "garage"))).toBe(true);
    expect(open(withState("a", "closed", "garage"))).toBe(false);
  });

  it("ignores other covers", () => {
    expect(open(withState("a", "open", "blind"))).toBe(false);
    expect(open()).toBe(false);
  });
});
