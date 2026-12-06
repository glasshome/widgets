import { screen } from "@solidjs/testing-library";
import { describe, expect, test } from "vitest";
import { catalogsOf } from "../catalog";
import { openClockSettings } from "./clock-host";

const CLOCK_STYLE_TITLE = "manifest.config.x-mnwg6y3lkn2hs3df.title";

const word = (tag: string, key: string): string => {
  const parts = catalogsOf("clock")[tag]?.[key];
  if (parts?.length !== 1 || typeof parts[0] !== "string") throw new Error(`clock ${tag} ${key}`);
  return parts[0];
};

// test-change-ok: R-37 the clock's hand-built dialog is the SDK settings view, so its cases move to the form
describe("the clock's settings view", () => {
  test("reads French from its catalog", () => {
    openClockSettings("fr");
    expect(screen.getByText(word("fr", CLOCK_STYLE_TITLE))).toBeTruthy();
  });

  test("reads German from its catalog", () => {
    openClockSettings("de");
    expect(screen.getByText(word("de", CLOCK_STYLE_TITLE))).toBeTruthy();
  });

  test("reads English with no catalog", () => {
    openClockSettings("en");
    expect(screen.getByText("Clock Style")).toBeTruthy();
  });
});
