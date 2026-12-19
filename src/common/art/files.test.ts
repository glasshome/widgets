import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const SRC = join(import.meta.dir, "../..");
const RELATIVE_IMPORT = /\bfrom\s+["'](\.{1,2}\/[^"']+)["']|\bimport\s+["'](\.{1,2}\/[^"']+)["']/g;
const FILE_NAME = /["']([a-z0-9-]+\.(?:webp|png|jpg))["']/g;

const widgets = readdirSync(SRC).filter((name) => existsSync(join(SRC, name, "index.tsx")));

function resolveImport(from: string, spec: string): string | undefined {
  const base = resolve(dirname(from), spec);
  return [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")].find(
    (path) => existsSync(path) && statSync(path).isFile(),
  );
}

function importClosure(entry: string): Set<string> {
  const seen = new Set<string>();
  const queue = [entry];
  for (let file = queue.pop(); file; file = queue.pop()) {
    if (seen.has(file) || !/\.tsx?$/.test(file)) continue;
    seen.add(file);
    for (const [, from, bare] of readFileSync(file, "utf8").matchAll(RELATIVE_IMPORT)) {
      const next = resolveImport(file, from ?? bare ?? "");
      if (next) queue.push(next);
    }
  }
  return seen;
}

/** Every file name a quoted literal in the widget's import closure gives, the names its code can pass to asset(). */
function namedFiles(widget: string): string[] {
  const names = new Set<string>();
  for (const file of importClosure(join(SRC, widget, "index.tsx"))) {
    for (const [, name] of readFileSync(file, "utf8").matchAll(FILE_NAME)) names.add(name ?? "");
  }
  return [...names].sort();
}

describe("widget files", () => {
  it.each(widgets)("%s ships every file its code names", (widget) => {
    const missing = namedFiles(widget).filter(
      (name) => !existsSync(join(SRC, widget, "files", name)),
    );
    expect(missing, `src/${widget}/files lacks these`).toEqual([]);
  });

  it("a file shared by several widgets is the same bytes in each", () => {
    const copies = new Map<string, string[]>();
    for (const widget of widgets) {
      const dir = join(SRC, widget, "files");
      if (!existsSync(dir)) continue;
      for (const name of readdirSync(dir)) copies.set(name, [...(copies.get(name) ?? []), widget]);
    }
    const differing = [...copies]
      .filter(([, owners]) => owners.length > 1)
      .filter(([name, owners]) => {
        const bytes = owners.map((owner) => readFileSync(join(SRC, owner, "files", name)));
        return bytes.some((copy) => !copy.equals(bytes[0] ?? Buffer.alloc(0)));
      })
      .map(([name, owners]) => `${name} (${owners.join(", ")})`);
    expect(differing).toEqual([]);
  });
});
