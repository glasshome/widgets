import type { WidgetDefinition } from "@glasshome/widget-sdk";
import {
  type DefinitionFields,
  readDefinition,
  resolveStoredConfig,
} from "@glasshome/widget-sdk/host";
import { describe, expect, it } from "vitest";
import corpus from "../fixtures/stored-configs.json";

type Definition = DefinitionFields<Record<string, unknown>>;
type Config = Record<string, unknown>;

const modules = import.meta.glob<{ default: WidgetDefinition<Record<string, unknown>> }>(
  "../../src/*/index.tsx",
  { eager: true },
);
const definitions: Record<string, Definition> = Object.fromEntries(
  Object.entries(modules).map(([path, mod]) => [path.split("/")[3], readDefinition(mod.default)]),
);

function definitionOf(widget: string): Definition {
  const def = definitions[widget];
  if (!def) throw new Error(`${widget}/index.tsx did not load`);
  return def;
}

function propertiesOf(def: Definition): Record<string, { singleSelect?: boolean }> {
  return (def.schema as { properties: Record<string, { singleSelect?: boolean }> }).properties;
}

/** Settings a widget dropped on purpose; any other stored key must survive. */
const DROPPED: Record<string, readonly string[]> = {
  "energy-balance": [
    "gridImportPowerEntity",
    "gridExportPowerEntity",
    "gridSignedPowerEntity",
    "solarPowerEntity",
    "homePowerEntity",
  ],
};

function expectLoadsWhole(widget: string, stored: Config) {
  const def = definitionOf(widget);
  const dropped = ["title", ...(DROPPED[widget] ?? [])];
  const from = typeof stored.configVersion === "number" ? stored.configVersion : 1;
  const steps = Object.entries(def.migrate ?? {})
    .map(([k, step]) => [Number(k), step] as const)
    .filter(([k]) => k > from)
    .sort(([a], [b]) => a - b);
  const out = resolveStoredConfig(def, stored);
  expect(out.failed ? out.reason : null).toBeNull();
  expect(out.failed).toBe(false);
  expect(out.migrated).toBe(steps.length > 0);
  expect(out.config.configVersion).toBe(Math.max(from, def.configVersion));
  const properties = propertiesOf(def);
  const fields = Object.keys(properties);
  for (const k of Object.keys(out.config)) expect([...fields, "configVersion"]).toContain(k);
  const source = steps.reduce<Config>((c, [, step]) => step(c), structuredClone(stored));
  // A stored title leaves for dash's widget name, which the label backfill copied first.
  expect(Object.keys(stored).filter((k) => !dropped.includes(k) && !(k in source))).toEqual([]);
  const kept = fields.filter((f) => f in source);
  const isRecord = (v: unknown) => v !== null && typeof v === "object" && !Array.isArray(v);
  const pick = (c: Config, keys: string[]) => Object.fromEntries(keys.map((k) => [k, c[k]]));
  const records = kept.filter((k) => isRecord(source[k]));
  const values = kept.filter((k) => !isRecord(source[k]));
  expect(pick(out.config, records)).toMatchObject(pick(source, records));
  expect(pick(out.config, values)).toEqual(pick(source, values));
  for (const k of fields.filter((f) => properties[f]?.singleSelect === true)) {
    const value = out.config[k];
    expect(Array.isArray(value)).toBe(true);
    expect((value as unknown[]).length).toBeLessThanOrEqual(1);
  }
}

describe("stored home configs load into every SDK 2 definition", () => {
  it.each(corpus.map((entry) => [`${entry.widget} ${entry.source}`, entry] as const))(
    "%s",
    (_, entry) => {
      const def = definitionOf(entry.widget);
      const config: Config = entry.config;
      const stored =
        entry.stamp && config.configVersion === undefined
          ? { ...config, configVersion: def.configVersion }
          : config;
      expectLoadsWhole(entry.widget, stored);
    },
  );

  const examples = Object.entries(definitions).flatMap(([widget, def]) =>
    (def.manifest.examples ?? []).map(
      (example, i) => [`${widget} example-${i}`, widget, example.config] as const,
    ),
  );

  it.each(examples)("%s at the current version", (_, widget, config) => {
    const def = definitionOf(widget);
    expectLoadsWhole(widget, { ...(config as Config), configVersion: def.configVersion });
  });
});
