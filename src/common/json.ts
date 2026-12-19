import type { JsonValue } from "@glasshome/widget-sdk";

/** A Date becomes its ISO string, a missing value null; a Map or function drops. */
export const toJson = (value: unknown): JsonValue => JSON.parse(JSON.stringify(value ?? null));
