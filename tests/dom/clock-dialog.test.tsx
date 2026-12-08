import { fireEvent, screen, within } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { getDefaultConfig } from "../../src/clock/utils";
import { openClockSettings } from "./clock-host";

function selectOf(label: string) {
  const trigger = screen.getByText(label).parentElement?.querySelector("button");
  if (!trigger) throw new Error(`${label} has no select`);
  return trigger;
}

function listboxOf(trigger: HTMLElement) {
  fireEvent.click(trigger);
  flush();
  flush();
  const id = trigger.getAttribute("aria-controls");
  const listbox = id ? document.getElementById(id) : null;
  if (!listbox) throw new Error("the select opened no listbox");
  return within(listbox);
}

describe("the clock's settings view", () => {
  it("offers the date format as a select and the seconds as a switch", () => {
    const { updateConfig } = openClockSettings("en", { ...getDefaultConfig(), showDate: true });

    expect(screen.getByRole("switch", { name: "Show Seconds" })).toBeTruthy();
    const dateFormat = selectOf("Date Format");
    expect(dateFormat.textContent).toContain("Automatic");

    fireEvent.click(listboxOf(dateFormat).getByRole("option", { name: "DD/MM/YYYY" }));
    flush();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(updateConfig).toHaveBeenCalledWith(
      expect.objectContaining({ dateFormat: "DD/MM/YYYY" }),
    );
  });

  it("hints at the time zone format under its label", () => {
    openClockSettings();

    expect(screen.getByText("e.g. America/New_York (leave empty for local)")).toBeTruthy();
  });

  it("saves the seconds switch", () => {
    const { updateConfig } = openClockSettings();

    fireEvent.click(screen.getByRole("switch", { name: "Show Seconds" }));
    flush();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(updateConfig).toHaveBeenCalledWith(expect.objectContaining({ showSeconds: true }));
  });

  it("lists Automatic first and names the time format choices in words", () => {
    openClockSettings();

    const options = listboxOf(selectOf("Time Format"));
    expect(options.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Automatic",
      "24-hour",
      "12-hour",
    ]);
  });

  it("shows the digital settings for a digital clock and the face settings for an analog one", () => {
    const shown = (label: string) => screen.queryByText(label) !== null;
    openClockSettings("en", { ...getDefaultConfig(), clockStyle: "digital" });
    expect(["Layout", "Font Size"].map(shown)).toEqual([true, true]);
    expect(["Clock Size", "Analog Options", "Date Format"].map(shown)).toEqual([
      false,
      false,
      false,
    ]);

    fireEvent.click(listboxOf(selectOf("Clock Style")).getByRole("option", { name: "Analog" }));
    flush();
    expect(["Clock Size", "Analog Options", "Tick Marks"].map(shown)).toEqual([true, true, true]);
    expect(["Layout", "Font Size"].map(shown)).toEqual([false, false]);
  });

  it("a square clock keeps its face settings without the analog size", () => {
    openClockSettings("en", { ...getDefaultConfig(), clockStyle: "square" });
    expect(screen.queryByText("Analog Options")).not.toBeNull();
    expect(screen.queryByText("Clock Size")).toBeNull();
  });

  it("shows the date format once Show Date is on, and saves the hidden settings untouched", () => {
    const { updateConfig } = openClockSettings("en", {
      ...getDefaultConfig(),
      layout: "stacked",
      dateFormat: "YYYY-MM-DD",
    });
    fireEvent.click(screen.getByRole("switch", { name: "Show Date" }));
    flush();
    expect(selectOf("Date Format").textContent).toContain("YYYY-MM-DD");
    fireEvent.click(listboxOf(selectOf("Clock Style")).getByRole("option", { name: "Analog" }));
    flush();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(updateConfig).toHaveBeenCalledWith(
      expect.objectContaining({ clockStyle: "analog", showDate: true, layout: "stacked" }),
    );
  });

  it("names the automatic layout in full in its list", () => {
    openClockSettings();
    const options = listboxOf(selectOf("Layout"));
    expect(options.getByRole("option", { name: "Auto (based on widget shape)" })).toBeTruthy();
  });

  it("names the square face in full in its list", () => {
    openClockSettings();
    const options = listboxOf(selectOf("Clock Style"));
    expect(options.getByRole("option", { name: "Square (edge ticks)" })).toBeTruthy();
  });
});
