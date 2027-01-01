import { readDefinition, resolveStoredConfig } from "@glasshome/widget-sdk/host";
import type { WidgetDefinition } from "@glasshome/widget-sdk";
import { describe, expect, test } from "vitest";

const modules = import.meta.glob<{ default: WidgetDefinition<Record<string, unknown>> }>(
  "../../src/*/index.tsx",
  { eager: true },
);
const definitions = Object.fromEntries(
  Object.entries(modules).map(([path, mod]) => [path, { default: readDefinition(mod.default) }]),
);
const versionOf = (dir: string) => definitions[`../../src/${dir}/index.tsx`]?.default.configVersion;

describe("config versions of the stock widgets", () => {
  test("each widget builds at the version its homes already store", () => {
    expect({
      area: versionOf("area"),
      climate: versionOf("climate"),
      clock: versionOf("clock"),
      cover: versionOf("cover"),
      "energy-balance": versionOf("energy-balance"),
      "energy-flow": versionOf("energy-flow"),
      "picture-frame": versionOf("picture-frame"),
      light: versionOf("light"),
    }).toEqual({
      area: 3,
      climate: 3,
      clock: 2,
      cover: 3,
      "energy-balance": 3,
      "energy-flow": 6,
      "picture-frame": 2,
      light: 2,
    });
  });

  const CURRENT = [
    ["area", 3],
    ["cover", 3],
    ["picture-frame", 2],
  ] as const;

  test.each(CURRENT)(
    "%s: a config stored at %i resolves unchanged and is not written back",
    (dir, version) => {
      const definition = definitions[`../../src/${dir}/index.tsx`]?.default;
      if (!definition) throw new Error(`${dir}/index.tsx did not load`);
      const resolved = resolveStoredConfig(definition, {
        ...definition.defaultConfig,
        configVersion: version,
      });
      expect(resolved).toMatchObject({ migrated: false, failed: false });
      expect(resolved.config.configVersion).toBe(version);
    },
  );

  test.each(CURRENT)("%s: a config stored at 1 is stamped %i and written back", (dir, version) => {
    const definition = definitions[`../../src/${dir}/index.tsx`]?.default;
    if (!definition) throw new Error(`${dir}/index.tsx did not load`);
    const resolved = resolveStoredConfig(definition, { ...definition.defaultConfig });
    expect(resolved).toMatchObject({ migrated: true, failed: false });
    expect(resolved.config.configVersion).toBe(version);
  });

  test("a stored title leaves when the name moves to dash", () => {
    const definition = definitions["../../src/light/index.tsx"]?.default;
    if (!definition) throw new Error("light/index.tsx did not load");
    const resolved = resolveStoredConfig(definition, {
      ...definition.defaultConfig,
      configVersion: 1,
      title: "Reading lamp",
    });
    expect(resolved).toMatchObject({ migrated: true, failed: false });
    expect(resolved.config).not.toHaveProperty("title");
  });
});
