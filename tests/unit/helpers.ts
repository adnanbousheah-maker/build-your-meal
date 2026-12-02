import { readFileSync } from "node:fs";
import seed from "../../data/seed/demo-restaurant.json";
import drinks from "./fixtures/drinks.json";
import { RestaurantData } from "@/engine/types";
import { PackManifest } from "@/engine/pack";
import { buildCatalog } from "@/engine/catalog";

/** The burger-only demo seed. */
export const seedData = RestaurantData.parse(seed);

/**
 * Engine tests run against the seed + the (parked) drink fixture, so the
 * generic engine keeps covering both stack and fill builders.
 */
export const data = RestaurantData.parse({
  ...seed,
  builders: [...seed.builders, drinks.builder],
  drink_presets: drinks.drink_presets,
  combos: [...seed.combos, ...drinks.combos],
  training: {
    ...seed.training,
    recipes: [...seed.training.recipes, ...drinks.recipes],
    rush_modifiers: [...seed.training.rush_modifiers, ...drinks.rush_modifiers],
  },
});
export const manifest = PackManifest.parse(
  JSON.parse(readFileSync(`assets/packs/flat-warm/manifest.json`, "utf8")),
);
export const cat = buildCatalog(data, manifest);
export const burgerBuilder = data.builders.find((b) => b.kind === "stack")!;
export const drinkBuilder = data.builders.find((b) => b.kind === "fill")!;
export const ing = (key: string) => {
  const i = cat.ingredients.get(key);
  if (!i) throw new Error(`no ingredient ${key}`);
  return i;
};
export const recipe = (key: string) => data.training.recipes.find((r) => r.key === key)!;
export const preset = (key: string) => data.presets.find((p) => p.key === key)!;
export const CLASSIC = preset("classic").layers;
