import { field } from "@glasshome/widget-sdk";

export const settings = {
  co2IntensityEntity: field.entity("sensor", {
    title: "Grid carbon",
    description: "CO2 per kWh, from Electricity Maps in Home Assistant.",
  }),
  fossilFuelEntity: field.entity("sensor", {
    title: "Fossil share",
    description: "How much of the grid's power comes from fossil fuels, from Electricity Maps.",
  }),
  priceEntity: field.entity("sensor", {
    title: "Electricity price",
    description: "A live price sensor, like Nordpool or Tibber.",
    advanced: true,
  }),
  cheapBelow: field.number({
    title: "Cheap below",
    description: "Prices under this show as cheap, in your price sensor's unit.",
    placeholder: "0.15",
    advanced: true,
    issues: { "needs-price": "Pick an electricity price to use this." },
  }),
};
