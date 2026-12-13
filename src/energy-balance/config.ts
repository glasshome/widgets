import { field } from "@glasshome/widget-sdk";

const energyEntity = (title: string, description: string, advanced = true) =>
  field.entity("sensor", { title, description, deviceClass: "energy", advanced });

const powerEntity = (title: string, description: string) =>
  field.entity("sensor", { title, description, deviceClass: "power", advanced: true });

export const settings = {
  solarEnergyEntity: energyEntity(
    "Solar energy",
    "What your panels make. Leave empty without solar.",
    false,
  ),
  gridImportEnergyEntity: energyEntity(
    "Energy from the grid",
    "What you buy. This one alone is enough to start.",
    false,
  ),
  gridExportEnergyEntity: energyEntity("Energy to the grid", "What you sell back."),
  batteryChargeEnergyEntity: energyEntity("Battery charged", "Energy stored in a home battery."),
  batteryDischargeEnergyEntity: energyEntity("Battery used", "Energy taken from a home battery."),
  homeEnergyEntity: energyEntity("Home use", "Leave empty to work it out from the others."),
  gridImportPowerEntity: powerEntity("Power from the grid now", "For the Now view."),
  gridExportPowerEntity: powerEntity("Power to the grid now", "For the Now view."),
  gridSignedPowerEntity: powerEntity(
    "Grid power now, both ways",
    "One sensor that goes below zero when power goes out. Use it instead of the two above.",
  ),
  solarPowerEntity: powerEntity("Solar power now", "For the Now view."),
  homePowerEntity: powerEntity("Home power now", "For the Now view."),
};
