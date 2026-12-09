import type { WidgetDefinition } from "@glasshome/widget-sdk";
import { readDefinition } from "@glasshome/widget-sdk/host";
import { conditionProblems } from "@glasshome/widget-sdk/testing";
import { describe, expect, test } from "vitest";

const modules = import.meta.glob<{ default: WidgetDefinition<Record<string, unknown>> }>(
  "../../src/*/index.tsx",
  { eager: true },
);
const definitions = Object.fromEntries(
  Object.entries(modules).map(([path, mod]) => [path, { default: readDefinition(mod.default) }]),
);

describe("settings conditions", () => {
  test.each(Object.keys(definitions).sort())("%s: every when can hold", (path) => {
    const definition = definitions[path]?.default;
    if (!definition) throw new Error(`${path} did not load`);
    expect(conditionProblems(definition.schema)).toEqual([]);
  });
});
