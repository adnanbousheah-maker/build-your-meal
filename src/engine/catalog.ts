/**
 * Lookups shared by the engine: which ingredient an asset key belongs to,
 * which part of the bun it is, and the pack geometry/drink metadata.
 */
import type { PackManifest } from "./pack";
import type { Builder, Ingredient, RestaurantData } from "./types";

export type LayerRole = "bun_bottom" | "bun_top" | "single";

export interface AssetRef {
  ingredient: Ingredient;
  role: LayerRole;
}

export interface Catalog {
  data: RestaurantData;
  manifest: PackManifest;
  ingredients: Map<string, Ingredient>;
  byAsset: Map<string, AssetRef>;
}

export function buildCatalog(data: RestaurantData, manifest: PackManifest): Catalog {
  const ingredients = new Map<string, Ingredient>();
  const byAsset = new Map<string, AssetRef>();
  for (const ing of data.ingredients) {
    ingredients.set(ing.key, ing);
    if (ing.asset) byAsset.set(ing.asset, { ingredient: ing, role: "single" });
    if (ing.asset_bottom) byAsset.set(ing.asset_bottom, { ingredient: ing, role: "bun_bottom" });
    if (ing.asset_top) byAsset.set(ing.asset_top, { ingredient: ing, role: "bun_top" });
  }
  return { data, manifest, ingredients, byAsset };
}

export function getBuilder(data: RestaurantData, key: string): Builder | undefined {
  return data.builders.find((b) => b.key === key);
}

export function stackBuilder(data: RestaurantData): Builder | undefined {
  return data.builders.find((b) => b.kind === "stack");
}

export function fillBuilder(data: RestaurantData): Builder | undefined {
  return data.builders.find((b) => b.kind === "fill");
}

/** Category used by rules and auto-order: bun parts get bun_top/bun_bottom. */
export function layerCategory(cat: Catalog, asset: string): string {
  const ref = cat.byAsset.get(asset);
  if (ref) return ref.role === "single" ? ref.ingredient.category : ref.role;
  return cat.manifest.burger[asset]?.category ?? "extra";
}

/** Asset keys an ingredient puts on the stack (buns: [bottom, top]). */
export function ingredientAssets(ing: Ingredient): { bottom?: string; top?: string; single?: string } {
  if (ing.asset_bottom || ing.asset_top) return { bottom: ing.asset_bottom, top: ing.asset_top };
  return { single: ing.asset ?? ing.key };
}

/** Vessel back/front assets + capacity for a drink builder's vessel id. */
export function vesselFor(manifest: PackManifest, vessel: string | undefined) {
  const entries = Object.entries(manifest.drink);
  const back =
    entries.find(([, d]) => d.vessel === vessel && d.capacity_ml !== undefined) ??
    entries.find(([, d]) => d.category === "vessel" && d.capacity_ml !== undefined);
  if (!back) return null;
  const front = entries.find(([k, d]) => d.vessel === back[1].vessel && k !== back[0]);
  return {
    back: back[0],
    front: front?.[0] ?? null,
    capacity: back[1].capacity_ml ?? 400,
    interior: back[1].interior ?? [],
    size: back[1].size ?? [300, 420],
    opaque: Boolean(back[1].opaque),
  };
}
