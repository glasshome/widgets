import type { WidgetDefinition } from "@glasshome/widget-sdk";
import { conditionProblems } from "@glasshome/widget-sdk/testing";
import { describe, expect, test } from "vitest";

const definitions = import.meta.glob<{ default: WidgetDefinition<Record<string, unknown>, never> }>(
  "../../src/*/index.tsx",
  { eager: true },
);

describe("settings conditions", () => {
  test.each(Object.keys(definitions).sort())("%s: every when can hold", (path) => {
    const definition = definitions[path]?.default;
    if (!definition) throw new Error(`${path} did not load`);
    expect(conditionProblems(definition.schema)).toEqual([]);
  });
});
