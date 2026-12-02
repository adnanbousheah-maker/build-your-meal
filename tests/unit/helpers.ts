import { readFileSync } from "node:fs";
import seed from "../../data/seed/demo-restaurant.json";
import { RestaurantData } from "@/engine/types";
import { PackManifest } from "@/engine/pack";
import { buildCatalog } from "@/engine/catalog";

export const data = RestaurantData.parse(seed);
export const manifest = PackManifest.parse(
  JSON.parse(readFileSync(`assets/packs/${data.restaurant.asset_pack}/manifest.json`, "utf8")),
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
