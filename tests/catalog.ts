import { compileCatalogDir } from "@glasshome/widget-contract/catalog-build";
import type { CompiledCatalog } from "@glasshome/widget-contract/i18n-format";
import type { TestLanguage } from "@glasshome/widget-sdk/testing/tools";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const SRC = join(import.meta.dirname, "..", "src");
const SHARED_IMPORT = /from "\.\.\/(common|_[^/"]+)/g;

function sharedFoldersOf(dir: string, seen = new Set<string>()): Set<string> {
  for (const file of readdirSync(join(SRC, dir), { recursive: true, encoding: "utf8" })) {
    if (!/\.tsx?$/.test(file)) continue;
    for (const [, folder] of readFileSync(join(SRC, dir, file), "utf8").matchAll(SHARED_IMPORT)) {
      if (folder && folder !== dir && !seen.has(folder)) {
        seen.add(folder);
        sharedFoldersOf(folder, seen);
      }
    }
  }
  return seen;
}

export function catalogsOf(dir: string): Record<string, CompiledCatalog> {
  const merged = compileCatalogDir(join(SRC, dir, "locales"));
  for (const folder of sharedFoldersOf(dir)) {
    const locales = join(SRC, folder, "locales");
    if (!existsSync(locales)) continue;
    for (const [tag, catalog] of Object.entries(compileCatalogDir(locales))) {
      merged[tag] = { ...catalog, ...merged[tag] };
    }
  }
  return merged;
}

export function language(dir: string, tag: "en" | "fr" | "de" | "en-XA"): TestLanguage {
  const catalogs = catalogsOf(dir);
  const catalog = catalogs[tag];
  if (!catalog) throw new Error(`${dir} has no ${tag} catalog`);
  return {
    language: tag,
    formatting: tag.startsWith("en") ? "en-US" : tag,
    catalog: tag === "en" ? null : catalog,
    english: catalogs.en ?? null,
  };
}
