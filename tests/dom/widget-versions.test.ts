import { resolveStoredConfig } from "@glasshome/widget-sdk/host";
import type { WidgetDefinition } from "@glasshome/widget-sdk";
import { describe, expect, test } from "vitest";

const definitions = import.meta.glob<{ default: WidgetDefinition<Record<string, unknown>> }>(
  "../../src/*/index.tsx",
  { eager: true },
);
const versionOf = (dir: string) => definitions[`../../src/${dir}/index.tsx`]?.default.configVersion;

describe("config versions of the stock widgets", () => {
  test("each widget builds at the version its homes already store", () => {
    expect({
      area: versionOf("area"),
      climate: versionOf("climate"),
      clock: versionOf("clock"),
      cover: versionOf("cover"),
      "energy-flow": versionOf("energy-flow"),
      "picture-frame": versionOf("picture-frame"),
      light: versionOf("light"),
    }).toEqual({
      area: 2,
      climate: 2,
      clock: 2,
      cover: 2,
      "energy-flow": 4,
      "picture-frame": 2,
      light: 1,
    });
  });

  test.each(["area", "cover", "picture-frame"])(
    "%s: a config stored at 2 resolves unchanged and is not written back",
    (dir) => {
      const definition = definitions[`../../src/${dir}/index.tsx`]?.default;
      if (!definition) throw new Error(`${dir}/index.tsx did not load`);
      const resolved = resolveStoredConfig(definition, {
        ...definition.defaultConfig,
        configVersion: 2,
      });
      expect(resolved).toMatchObject({ migrated: false, failed: false });
      expect(resolved.config.configVersion).toBe(2);
    },
  );

  test.each(["area", "cover", "picture-frame"])(
    "%s: a config stored at 1 is stamped 2 and written back",
    (dir) => {
      const definition = definitions[`../../src/${dir}/index.tsx`]?.default;
      if (!definition) throw new Error(`${dir}/index.tsx did not load`);
      const resolved = resolveStoredConfig(definition, { ...definition.defaultConfig });
      expect(resolved).toMatchObject({ migrated: true, failed: false });
      expect(resolved.config.configVersion).toBe(2);
    },
  );
});
