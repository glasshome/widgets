import { describe, expect, test } from "bun:test";
import { languageTools } from "@glasshome/widget-sdk/testing/tools";
import { language } from "../../tests/catalog";
import { DOMAIN_SPECS, needsArea, resolveChip, visibleCount, WATCH_DOMAIN } from "./items";

const tools = languageTools(language("header", "en"));
const hallOff = { id: "light.hall", kind: "light", state: "off", name: "Hall light" };
const entities = [
  { id: "light.kitchen", kind: "light", state: "on", name: "Kitchen light" },
  hallOff,
  { id: "lock.front", kind: "lock", state: "unlocked", name: "Front door" },
  { id: "sensor.power", kind: "sensor", state: "412", name: "Power", unit: "W", icon: "mdi:flash" },
];

describe("resolveChip", () => {
  test("a counting chip counts what is on and taps to fix it", () => {
    expect(resolveChip({ shows: "lights" }, entities, tools)).toMatchObject({
      value: "1",
      ids: ["light.kitchen"],
      command: { word: "power", value: false },
    });
  });

  test("a counting chip with nothing on shows nothing at all", () => {
    expect(resolveChip({ shows: "lights" }, [hallOff], tools)).toBeNull();
  });

  test("only these counts just the entities named, ignoring the rest", () => {
    const kitchenOn = { id: "light.kitchen", kind: "light", state: "on" };
    const two = [kitchenOn, { id: "light.hall", kind: "light", state: "on" }];
    expect(resolveChip({ shows: "lights", only: ["light.kitchen"] }, two, tools)).toMatchObject({
      value: "1",
      ids: ["light.kitchen"],
    });
    expect(resolveChip({ shows: "lights", only: [] }, two, tools)).toMatchObject({ value: "2" });
    expect(resolveChip({ shows: "lights", only: ["light.hall"] }, [kitchenOn], tools)).toBeNull();
  });

  test("doors, gates, garage doors and unclassed covers never join the covers chip's one-tap close", () => {
    const covers = [
      { id: "cover.blind", kind: "cover", state: "open", deviceClass: "blind" },
      { id: "cover.unclassed", kind: "cover", state: "open" },
      { id: "cover.garage", kind: "cover", state: "open", deviceClass: "garage" },
      { id: "cover.gate", kind: "cover", state: "open", deviceClass: "gate" },
      { id: "cover.patio", kind: "cover", state: "open", deviceClass: "door" },
    ];
    expect(resolveChip({ shows: "covers" }, covers, tools)).toMatchObject({
      value: "1",
      ids: ["cover.blind"],
    });
    expect(resolveChip({ shows: "covers" }, covers.slice(1), tools)).toBeNull();
  });

  test("every counting kind names a real domain", () => {
    for (const domain of Object.values(WATCH_DOMAIN)) {
      expect(DOMAIN_SPECS[domain]).toBeDefined();
    }
  });

  test("a value chip shows its value with the unit", () => {
    expect(
      resolveChip({ shows: "value", entityId: ["sensor.power"] }, entities, tools),
    ).toMatchObject({
      value: "412 W",
      icon: "mdi:flash",
    });
  });

  test("a value chip without its entity shows nothing", () => {
    expect(resolveChip({ shows: "value", entityId: ["sensor.gone"] }, entities, tools)).toBeNull();
    expect(resolveChip({ shows: "value", entityId: [] }, entities, tools)).toBeNull();
  });

  test("an action chip is icon only and runs its entity", () => {
    const pressable = [
      ...entities,
      { id: "scene.movie", kind: "scene", state: "2026-12-01T20:00:00+00:00" },
      { id: "script.night", kind: "scene", state: "off" },
    ];
    expect(
      resolveChip({ shows: "action", entityId: ["scene.movie"] }, pressable, tools),
    ).toMatchObject({
      value: null,
      ids: ["scene.movie"],
      command: { word: "press" },
    });
    expect(
      resolveChip({ shows: "action", entityId: ["script.night"] }, pressable, tools),
    ).toMatchObject({ ids: ["script.night"], command: { word: "press" } });
  });

  test("an action chip on a button, a helper button or an automation is refused", () => {
    const loaded = [
      ...entities,
      { id: "button.doorbell", kind: "button", state: null },
      { id: "input_button.reset", kind: "input_button", state: null },
      { id: "automation.morning", kind: "automation", state: "on" },
    ];
    for (const id of ["button.doorbell", "input_button.reset", "automation.morning"])
      expect(resolveChip({ shows: "action", entityId: [id] }, loaded, tools)).toBeNull();
  });

  test("an action chip on a domain nothing can run shows nothing", () => {
    expect(
      resolveChip({ shows: "action", entityId: ["sensor.power"] }, entities, tools),
    ).toBeNull();
  });

  test("a counting chip says what its count is", () => {
    expect(resolveChip({ shows: "locks" }, entities, tools)).toMatchObject({
      value: "1",
      wordKey: "chip.count.lock",
    });
    expect(resolveChip({ shows: "lights" }, entities, tools)).toMatchObject({
      wordKey: "chip.count.light",
    });
  });

  test("every watched domain names a state and a command", () => {
    for (const spec of Object.values(DOMAIN_SPECS)) {
      expect(spec.activeState.length).toBeGreaterThan(0);
      expect(spec.command.word.length).toBeGreaterThan(0);
    }
  });
});

describe("visibleCount", () => {
  test("keeps what fits, dropping from the end", () => {
    expect(visibleCount(900, 3)).toBe(3);
    expect(visibleCount(430, 3)).toBe(2);
    expect(visibleCount(260, 3)).toBe(0);
  });

  test("an unmeasured tile shows everything", () => {
    expect(visibleCount(0, 4)).toBe(4);
  });
});

describe("needsArea", () => {
  test("area scope without an area is unconfigured, every other scope is fine", () => {
    expect(needsArea({ scope: "area" })).toBe(true);
    expect(needsArea({ scope: "area", areaId: "kitchen" })).toBe(false);
    expect(needsArea({ scope: "dashboard" })).toBe(false);
    expect(needsArea({ scope: "home" })).toBe(false);
  });
});
