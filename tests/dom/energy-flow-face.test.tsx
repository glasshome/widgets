import { render } from "@solidjs/testing-library";
import { WidgetLanguage } from "@glasshome/widget-sdk/testing";
import { languageTools } from "@glasshome/widget-sdk/testing/tools";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test } from "vitest";
import { FlowFace } from "../../src/energy-flow/face";
import { resolveFlow } from "../../src/energy-flow/graph-adapter";
import { homeNow } from "../../src/energy-flow/home";
import type { FlowNodeConfig } from "../../src/energy-flow/node-model";
import { EnergyFlowSheet } from "../../src/energy-flow/sheet";
import { language } from "../catalog";

const en = language("energy-flow", "en");
const tools = languageTools(en);

const twoWay = { signed: [], signedOutbound: false };
const NODES: FlowNodeConfig[] = [
  {
    kind: "input",
    type: "solar",
    entities: ["sensor.solar"],
    label: "Solar",
    icon: "mdi:solar-power",
    level: [],
  },
  {
    kind: "bidirectional",
    type: "battery",
    positive: ["sensor.cell"],
    negative: [],
    ...twoWay,
    priced: false,
    label: "Battery",
    icon: "mdi:battery",
    level: ["sensor.soc"],
  },
  {
    kind: "bidirectional",
    type: "grid",
    positive: ["sensor.grid"],
    negative: [],
    ...twoWay,
    priced: true,
    label: "Grid",
    icon: "mdi:transmission-tower",
    level: [],
  },
  {
    kind: "output",
    type: "car",
    entities: ["sensor.car"],
    remainder: false,
    label: "Car",
    icon: "mdi:car-electric",
    level: [],
  },
  { kind: "output", type: "other", entities: [], remainder: true, label: "", icon: "", level: [] },
];

const READINGS: Record<string, number> = {
  "sensor.solar": 3638,
  "sensor.cell": 1500,
  "sensor.grid": 662,
  "sensor.car": 1800,
  "sensor.soc": 84,
};

const resolved = (nodes = NODES, readings = READINGS) =>
  resolveFlow(nodes, (id) => readings[id] ?? null, false, tools);

function face(nodes = NODES, readings = READINGS, box = { w: 408, h: 328 }) {
  const home = homeNow(resolved(nodes, readings), tools, 50);
  return render(() => (
    <WidgetLanguage {...en}>
      <FlowFace home={home} box={box} />
    </WidgetLanguage>
  ));
}

/** The words of each block, as they are read out. */
const said = (view: ReturnType<typeof face>) =>
  [...view.container.querySelectorAll(".en-t")].map((block) =>
    [...block.children].map((part) => part.textContent).join(" "),
  );

afterEach(() => document.documentElement.classList.remove("reduce-motion"));

describe("the energy flow's face", () => {
  test("shows what the home uses, where it comes from and where it goes", () => {
    const view = face();
    expect(said(view).sort()).toEqual(
      [
        "3.6 kW Solar",
        "84% 1.5 kW out",
        "662 W Buying 50% clean",
        "5.8 kW Home",
        "1.8 kW Car",
        "4.0 kW Everything else",
      ].sort(),
    );
    expect(view.container.querySelectorAll(".flow-lit")).toHaveLength(1);
  });

  test("a device with no photo shows the icon its owner picked", () => {
    const pump: FlowNodeConfig = {
      kind: "output",
      type: "other",
      entities: ["sensor.car"],
      remainder: false,
      label: "Pool",
      icon: "mdi:pool",
      level: [],
    };
    const photos = (view: ReturnType<typeof face>) => view.container.querySelectorAll("img").length;
    const withCar = face();
    const withPump = face(NODES.map((node, i) => (i === 3 ? pump : node)));
    expect(photos(withPump)).toBe(photos(withCar) - 1);
    expect(withPump.container.querySelectorAll(".flow-key")).toHaveLength(
      withCar.container.querySelectorAll(".flow-key").length + 1,
    );
  });

  test("an icon from another set changes no picture, colour or word", () => {
    const html = (view: ReturnType<typeof face>) => view.container.innerHTML;
    const chosen = NODES.filter((node) => node.type !== "other");
    const drawn = html(face(chosen));
    const other = face(chosen.map((node) => ({ ...node, icon: "phu:anything" })));
    const scrub = (text: string) => text.replace(/id="[^"]*"|url\([^)]*\)/g, "");
    expect(scrub(html(other))).toBe(scrub(drawn));
  });

  test("a solar sensor that went silent leaves two question marks, its own and the home's", () => {
    const { "sensor.solar": _, ...rest } = READINGS;
    const view = face(NODES.slice(0, 4), rest);
    const words = said(view).filter((text) => text.startsWith("?"));
    expect(words.sort()).toEqual(["? Home", "? Solar, no reading"]);
  });

  test("light runs in every band, and none runs for someone who asked for less motion", () => {
    const lit = face();
    expect(lit.container.querySelectorAll(".en-light").length).toBe(3);
    lit.unmount();
    document.documentElement.classList.add("reduce-motion");
    const still = face();
    expect(still.container.querySelectorAll(".en-light")).toHaveLength(0);
    expect(still.container.querySelectorAll(".en-bands")).toHaveLength(1);
  });

  test("a band and its glow follow the power as it changes", () => {
    const now = (solar: number) =>
      homeNow(resolved(NODES, { ...READINGS, "sensor.solar": solar }), tools, 50);
    const [home, setHome] = createSignal(now(3638));
    const view = render(() => (
      <WidgetLanguage {...en}>
        <FlowFace home={home()} box={{ w: 408, h: 328 }} />
      </WidgetLanguage>
    ));
    const widths = (of: string) =>
      [...view.container.querySelectorAll(`${of} path`)].map((p) => p.getAttribute("stroke-width"));
    const before = widths(".en-band");
    expect(widths(".en-glow")).toEqual(before);
    setHome(now(900));
    flush();
    expect(widths(".en-band")).not.toEqual(before);
    expect(widths(".en-glow")).toEqual(widths(".en-band"));
  });

  test("with less motion each band still points the way its power goes", () => {
    document.documentElement.classList.add("reduce-motion");
    const still = face();
    const marked = [...still.container.querySelectorAll(".en-still")];
    expect(marked).toHaveLength(3);
    for (const band of marked) expect(band.querySelectorAll("b").length).toBeGreaterThan(0);
  });

  test("a thick band ends in nothing, its fade level with the picture it runs behind", () => {
    const view = face(NODES, { ...READINGS, "sensor.car": 5700 }, { w: 832, h: 500 });
    const fading = [...view.container.querySelectorAll("linearGradient")].filter(
      (paint) => paint.lastElementChild?.getAttribute("stop-opacity") === "0",
    );
    expect(fading).toHaveLength(1);
    expect(fading[0]?.getAttribute("y1")).toBe(fading[0]?.getAttribute("y2"));
  });

  test("a flat widget says the home's number and one thing beside it", () => {
    const view = face(NODES, READINGS, { w: 196, h: 72 });
    expect(said(view)).toEqual(["5.8 kW"]);
    expect(view.getByText("Buying 662 W")).toBeTruthy();
    expect(view.container.querySelectorAll(".flow-bar > i")).toHaveLength(3);
  });

  test("a long flat widget names every source beside the home's number", () => {
    const view = face(NODES, READINGS, { w: 408, h: 70 });
    expect(said(view).sort()).toEqual(
      ["1.5 kW Battery", "3.6 kW Solar", "5.8 kW", "662 W Buying"].sort(),
    );
    expect(view.getByText("Home")).toBeTruthy();
  });

  test("draws nothing before it has a size", () => {
    expect(face(NODES, READINGS, { w: 0, h: 0 }).container.querySelector(".en-face")).toBeNull();
  });

  test("the sheet behind it still says what the grid costs", () => {
    const view = render(() => (
      <WidgetLanguage {...en}>
        <EnergyFlowSheet flow={resolved()} tariff={{ currency: "€", rate: 0.3 }} />
      </WidgetLanguage>
    ));
    expect(view.getByText("Grid cost")).toBeTruthy();
  });
});
