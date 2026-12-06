import { ResponsiveDialog as RealResponsiveDialog } from "@glasshome/ui/solid";
import { fireEvent, render, within } from "@solidjs/testing-library";
import { WidgetLanguage } from "@glasshome/widget-sdk/testing";
import type { WidgetDialogProps } from "@glasshome/widget-sdk";
import type { JSX } from "@solidjs/web";
import { flush } from "solid-js";
import { describe, expect, test, vi } from "vitest";
import { ClockDialog } from "../../src/clock/dialog";
import type { ClockConfig } from "../../src/clock/types";
import { getDefaultConfig } from "../../src/clock/utils";
import { catalogsOf, language } from "../catalog";

const word = (tag: string, key: string): string => {
  const parts = catalogsOf("clock")[tag]?.[key];
  if (parts?.length !== 1 || typeof parts[0] !== "string") throw new Error(`clock ${tag} ${key}`);
  return parts[0];
};

const passthrough = (props: { children?: JSX.Element }) => <div>{props.children}</div>;

const stubs = {
  ResponsiveDialog: (props: { children?: JSX.Element }) => (
    <RealResponsiveDialog open>{props.children}</RealResponsiveDialog>
  ),
  ResponsiveDialogContent: passthrough,
  ResponsiveDialogBody: passthrough,
  ResponsiveDialogFooter: passthrough,
  Button: (props: { children?: JSX.Element; onClick?: () => void }) => (
    <button type="button" onClick={() => props.onClick?.()}>
      {props.children}
    </button>
  ),
} as unknown as Partial<WidgetDialogProps>;

const dialog = (tag: "en" | "fr" | "de", config: ClockConfig, onConfigSave = vi.fn()) =>
  render(() => (
    <WidgetLanguage {...language("clock", tag)}>
      <ClockDialog
        config={config}
        dialog={{ ...stubs, open: true, onOpenChange: () => {}, activeTab: "edit" }}
        onConfigSave={onConfigSave}
      />
    </WidgetLanguage>
  ));

describe("the clock's dialog", () => {
  test("the clock's dialog reads French from its catalog", () => {
    const view = dialog("fr", getDefaultConfig());
    expect(view.getByText(word("fr", "clock.dialog.style.label"))).toBeTruthy();
  });

  test("the clock's dialog reads English with no catalog", () => {
    const view = dialog("en", getDefaultConfig());
    expect(view.getByText("Clock Style")).toBeTruthy();
  });

  test("a migrated clock's dialog shows Automatic selected", () => {
    const onConfigSave = vi.fn();
    const config: ClockConfig = {
      ...getDefaultConfig(),
      timeFormat: "auto",
      dateFormat: "auto",
      showDate: true,
    };
    const view = dialog("en", config, onConfigSave);
    expect(view.getAllByText("Automatic")).toHaveLength(2);
    fireEvent.click(view.getByRole("button", { name: "Save" }));
    expect(onConfigSave).toHaveBeenCalledTimes(1);
    expect(onConfigSave.mock.calls[0]?.[0]).toMatchObject({
      timeFormat: "auto",
      dateFormat: "auto",
    });
  });

  test("Automatic is the first option of the time and the date select", () => {
    const config: ClockConfig = { ...getDefaultConfig(), showDate: true };
    const view = dialog("en", config);
    for (const label of ["Time Format", "Date Format"]) {
      const field = view.getByText(label).parentElement;
      const trigger = field?.querySelector("button");
      if (!trigger) throw new Error(`${label} has no select`);
      fireEvent.click(trigger);
      flush();
      flush();
      const listboxId = trigger.getAttribute("aria-controls");
      const listbox = listboxId ? document.getElementById(listboxId) : null;
      if (!listbox) throw new Error(`${label} opened no listbox`);
      const open = within(listbox);
      expect(open.getAllByRole("option")[0]?.textContent).toBe("Automatic");
      fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
      flush();
    }
  });

  test("a German date choice reads TT.MM.JJJJ, as the German clock writes the date", () => {
    const config: ClockConfig = { ...getDefaultConfig(), showDate: true };
    const view = dialog("de", config);
    const trigger = view
      .getByText(word("de", "clock.dialog.date.label"))
      .parentElement?.querySelector("button");
    if (!trigger) throw new Error("the date format has no select");
    fireEvent.click(trigger);
    flush();
    const listboxId = trigger.getAttribute("aria-controls");
    const listbox = listboxId ? document.getElementById(listboxId) : null;
    if (!listbox) throw new Error("the date format opened no listbox");
    expect(
      within(listbox)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual([word("de", "clock.dialog.date.auto"), "MM.TT.JJJJ", "TT.MM.JJJJ", "JJJJ-MM-TT"]);
  });

  test("a stored value the dialog does not know shows as written", () => {
    const config = { ...getDefaultConfig(), timeFormat: "36" } as unknown as ClockConfig;
    expect(dialog("en", config).getByText("36")).toBeTruthy();
  });

  test("a stored date format outside the options shows as written and stays out of the list", () => {
    const config = {
      ...getDefaultConfig(),
      showDate: true,
      dateFormat: "dd/mm",
    } as unknown as ClockConfig;
    const view = dialog("en", config);
    const trigger = view.getByText("Date Format").parentElement?.querySelector("button");
    if (!trigger) throw new Error("the date format has no select");
    expect(trigger.textContent).toBe("dd/mm");
    fireEvent.click(trigger);
    flush();
    const listboxId = trigger.getAttribute("aria-controls");
    const listbox = listboxId ? document.getElementById(listboxId) : null;
    if (!listbox) throw new Error("the date format opened no listbox");
    expect(within(listbox).queryByText("dd/mm")).toBeNull();
  });
});
