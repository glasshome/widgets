import { reservedKeys } from "@glasshome/widget-contract/catalog-reserved";
import type { WidgetDefinition } from "@glasshome/widget-sdk";
import { readDefinition } from "@glasshome/widget-sdk/host";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const SRC = join(import.meta.dirname, "..", "..", "src");
const DIST = join(import.meta.dirname, "..", "..", "dist");
const modules = import.meta.glob<{ default: WidgetDefinition<Record<string, unknown>> }>(
  "../../src/*/index.tsx",
  { eager: true },
);
const definitions = Object.fromEntries(
  Object.entries(modules).map(([path, mod]) => [path, { default: readDefinition(mod.default) }]),
);
const definitionOf = (dir: string) => definitions[`../../src/${dir}/index.tsx`];
const dirs = readdirSync(SRC, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== "common" && !d.name.startsWith("_"))
  .map((d) => d.name)
  .filter((dir) => definitionOf(dir) !== undefined)
  .sort();

const configKeys = (words: Readonly<Record<string, string>>): string[] =>
  Object.keys(words)
    .filter((key) => key.startsWith("manifest.config."))
    .sort();

describe("the form schema and the manifest", () => {
  test.each(dirs)("%s: the edit tab and the manifest name the same config keys", (dir) => {
    const module = definitionOf(dir);
    if (!module) throw new Error(`${dir}/index.tsx did not load`);
    const manifest = JSON.parse(readFileSync(join(DIST, dir, "manifest.json"), "utf-8")) as {
      name: string;
      schema?: object;
    };
    const fromDefinition = reservedKeys({
      name: manifest.name,
      // test-change-ok: the definition carries its schema, the manifest no longer does
      schema: module.default.schema,
    });
    expect(configKeys(fromDefinition)).toEqual(configKeys(reservedKeys(manifest)));
  });
});
