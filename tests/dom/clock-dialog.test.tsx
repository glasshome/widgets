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
});
