import { WidgetLanguage } from "@glasshome/widget-sdk/testing";
import { render } from "@solidjs/testing-library";
import { describe, expect, test } from "vitest";
import { PART_COLOURS } from "../../src/_energy-shared/colors";
import { GridFace, type GridNow } from "../../src/electricity-grid/face";
import { deriveVerdict, priceState } from "../../src/electricity-grid/verdict";
import { language } from "../catalog";

const now = (
  fossilPct: number | null,
  price: number | null | undefined = 0.18,
  co2: number | null | undefined = 142,
): GridNow => ({
  verdict: deriveVerdict({ fossilPct, price, cheapBelow: 0.2 }),
  price:
    price === undefined ? undefined : { price, unit: "EUR/kWh", state: priceState(price, 0.2) },
  co2,
});

const face = (grid: GridNow, box = { w: 832, h: 500 }) =>
  render(() => (
    <WidgetLanguage {...language("electricity-grid", "en")}>
      <GridFace grid={grid} box={box} />
    </WidgetLanguage>
  ));
type View = ReturnType<typeof face>;

/** The words of each block, as they are read out. */
const said = (view: View) =>
  [...view.container.querySelectorAll(".en-t")].map((block) =>
    [...block.children].map((part) => part.textContent).join(" "),
  );

describe("the electricity grid's face", () => {
  test("a clean and cheap grid says so, with the share, the price and the CO2", () => {
    expect(said(face(now(31)))).toEqual([
      "Good time Clean and cheap right now",
      "69% Clean power",
      "€0.18 Cheap now",
      "142 g CO2 per kWh",
    ]);
  });

  test("lights a wire for each sixth of the power that is clean", () => {
    const wires = (fossil: number) =>
      face(now(fossil)).container.querySelectorAll(".en-glow path").length;
    expect([wires(31), wires(81), wires(100)]).toEqual([4, 1, 0]);
  });

  test("a lit wire is one flat blue from edge to edge", () => {
    const { container } = face(now(31));
    const strokes = [...container.querySelectorAll(".en-glow path")].map((path) =>
      path.getAttribute("stroke"),
    );
    expect(new Set(strokes)).toEqual(new Set([PART_COLOURS.grid.dark]));
    expect(container.querySelectorAll("linearGradient")).toHaveLength(0);
  });

  test("without a fossil reading it reads ?, gives no verdict and lights nothing", () => {
    const view = face(now(null));
    expect(said(view)).toEqual([
      "? Clean power No reading right now",
      "€0.18 Cheap now",
      "142 g CO2 per kWh",
    ]);
    expect(view.container.querySelectorAll(".en-glow path")).toHaveLength(0);
    expect(view.container.querySelectorAll(".en-m[data-idle]")).toHaveLength(3);
  });

  test("a price or a CO2 reading that is missing takes only its own number with it", () => {
    expect(said(face(now(31, null, null)))).toEqual([
      "Good time Mostly clean power right now",
      "69% Clean power",
      "? Per kWh",
      "? CO2 per kWh",
    ]);
  });

  test("CO2 stands where a price would where no price was picked", () => {
    const grid = { ...now(81), price: undefined };
    expect(said(face(grid, { w: 408, h: 328 })).slice(1)).toEqual([
      "19% Clean power",
      "142 g CO2 per kWh",
    ]);
  });

  test("a fact its place would cut is left out", () => {
    const grid = { ...now(81, 0.31), co2: 142 };
    const facts = (w: number, h: number, more = {}) =>
      said(face({ ...grid, ...more }, { w, h })).slice(1);
    expect(facts(514, 156)).toEqual(["19% Clean power", "€0.31 Pricey now"]);
    expect(facts(620, 328)).toHaveLength(3);
    expect(facts(370, 70)).toEqual(["19% Clean", "€0.31 Per kWh"]);
    expect(facts(196, 156, { price: undefined })).toEqual(["19% Clean"]);
  });

  test("a narrow box says the share in short, whatever its height", () => {
    expect(said(face(now(81, 0.31), { w: 302, h: 242 }))[1]).toBe("19% Clean");
  });

  test("a small box says the verdict in short, with the share and the price", () => {
    const wait = now(81, 0.31);
    expect(said(face(wait, { w: 196, h: 156 }))).toEqual([
      "Wait a bit",
      "19% Clean",
      "€0.31 Per kWh",
    ]);
    expect(said(face(wait, { w: 196, h: 70 }))).toEqual(["Wait a bit 19% clean"]);
    expect(said(face(wait, { w: 408, h: 70 }))).toEqual([
      "Wait if you can Mostly fossil power right now",
      "19% Clean",
      "€0.31 Per kWh",
    ]);
  });
});
