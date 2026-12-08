import { fireEvent, screen, within } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, test } from "vitest";
import { getDefaultConfig } from "../../src/clock/utils";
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

describe("the clock's date format options", () => {
  const optionsOf = (tag: "en" | "de" | "fr") => {
    openClockSettings(tag, { ...getDefaultConfig(), showDate: true });
    const label =
      tag === "en" ? "Date Format" : word(tag, "manifest.config.x-mrqxizkgn5zg2ylu.title");
    const trigger = screen.getByText(label).parentElement?.querySelector("button");
    if (!trigger) throw new Error("the date format has no select");
    fireEvent.click(trigger);
    flush();
    flush();
    const listboxId = trigger.getAttribute("aria-controls");
    const listbox = listboxId ? document.getElementById(listboxId) : null;
    if (!listbox) throw new Error("the date format opened no listbox");
    return within(listbox)
      .getAllByRole("option")
      .map((option) => option.textContent);
  };

  test("a German date choice reads TT.MM.JJJJ, as the German clock writes the date", () => {
    expect(optionsOf("de")).toEqual([
      word("de", "manifest.config.x-mrqxizkgn5zg2ylu.labels.auto"),
      "MM.TT.JJJJ",
      "TT.MM.JJJJ",
      "JJJJ-MM-TT",
    ]);
  });

  test("a French date choice reads JJ/MM/AAAA", () => {
    expect(optionsOf("fr")).toEqual([
      word("fr", "manifest.config.x-mrqxizkgn5zg2ylu.labels.auto"),
      "MM/JJ/AAAA",
      "JJ/MM/AAAA",
      "AAAA-MM-JJ",
    ]);
  });

  test("English keeps the fixed patterns after Automatic", () => {
    expect(optionsOf("en")).toEqual(["Automatic", "MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"]);
  });
});
