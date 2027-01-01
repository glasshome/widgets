import { field } from "@glasshome/widget-sdk";

const powerEntities = (description: string) =>
  field.entities("sensor", { title: "Power sensors", description, deviceClass: "power" });

const powerEntity = (title: string, description: string) =>
  field.entity("sensor", { title, description, deviceClass: "power" });

const whatIsIt = { title: "What is it?" };

const looks = {
  label: field.text({ title: "Name", description: "Shown on the widget." }),
  icon: field.icon({ description: "Optional. Only changes how it looks." }),
  level: field.entity("sensor", {
    title: "Battery level",
    description: "Optional. Shows the charge in %.",
    deviceClass: "battery",
  }),
};

const nodeItem = field.variants(
  "kind",
  {
    input: {
      type: field.choice(["solar", "other"], {
        ...whatIsIt,
        labels: {
          solar: "Solar",
          other: "Something else",
        },
        icons: {
          solar: "mdi:solar-power-variant",
          other: "mdi:lightning-bolt",
        },
      }),
      ...looks,
      entities: powerEntities("In watts. Several sensors add up."),
    },
    output: {
      type: field.choice(
        ["car", "bike", "heat-pump", "washer", "boiler", "oven", "fridge", "home", "other"],
        {
          ...whatIsIt,
          labels: {
            car: "Car",
            bike: "Bike",
            "heat-pump": "Heat pump",
            washer: "Washing machine",
            boiler: "Water heater",
            oven: "Oven",
            fridge: "Fridge",
            home: "Whole home",
            other: "Something else",
          },
          icons: {
            car: "mdi:car-electric",
            bike: "mdi:bicycle-electric",
            "heat-pump": "mdi:heat-pump",
            washer: "mdi:washing-machine",
            boiler: "mdi:water-boiler",
            oven: "mdi:stove",
            fridge: "mdi:fridge",
            home: "mdi:home-lightning-bolt",
            other: "mdi:power-plug",
          },
        },
      ),
      ...looks,
      entities: powerEntities("In watts. Several sensors add up."),
      remainder: field.toggle({
        title: "Everything else",
        description:
          "Shows the rest of what the home uses, so the flow always adds up. Only one can.",
      }),
    },
    bidirectional: {
      type: field.choice(["battery", "grid", "car", "other"], {
        ...whatIsIt,
        labels: {
          battery: "Battery",
          grid: "Grid",
          car: "Car",
          other: "Something else",
        },
        icons: {
          battery: "mdi:battery-high",
          grid: "mdi:transmission-tower",
          car: "mdi:car-electric",
          other: "mdi:swap-horizontal",
        },
      }),
      ...looks,
      positive: powerEntity(
        "Power in",
        "In watts, like power bought from the grid or a battery giving power.",
      ),
      negative: powerEntity(
        "Power out",
        "In watts, like power sold to the grid or a battery charging.",
      ),
      signed: powerEntity(
        "One sensor for both ways",
        "Positive means power into the home. Used instead of the two above.",
      ),
      signedOutbound: field.toggle({
        title: "Positive means power out",
        description:
          "Turn on if the sensor reads positive while power leaves the home, like a battery charging.",
      }),
      priced: field.toggle({
        title: "Show its cost",
        description: "Prices power in and out at your price per kWh.",
      }),
    },
  },
  {
    title: "Kind",
    labels: { input: "Source", output: "Use", bidirectional: "Both ways" },
  },
);

const nodesField = field.list(nodeItem, {
  title: "Sources and uses",
  description:
    "Solar feeds the home, a car or heat pump draws from it, a battery or the grid goes both ways.",
  max: 12,
  addLabel: "Add source or use",
  labelField: "label",
  issues: {
    "one-remainder": "Only one can show everything else.",
    "needs-output": "Add a use or a both-ways one, so the power has somewhere to go.",
    "remainder-needs-input": "Everything else needs a source or a both-ways one feeding it.",
  },
});

export const settings = {
  nodes: nodesField,
  sunEntity: field.entity("sun", {
    title: "Sun",
    description: "At night, solar reads Back at sunrise instead of idle.",
    advanced: true,
  }),
  fossilFuelEntity: field.entity("sensor", {
    title: "Fossil share of the grid",
    description: "Shows how clean the power you buy is, from Electricity Maps.",
    advanced: true,
  }),
  tariffCurrency: field.text({
    title: "Currency",
    description: "Shows what power costs, with a price per kWh.",
    placeholder: "€",
    advanced: true,
  }),
  tariffRate: field.number({
    title: "Price per kWh",
    description: "Shows what power costs, with a currency.",
    placeholder: "0.30",
    advanced: true,
  }),
};
