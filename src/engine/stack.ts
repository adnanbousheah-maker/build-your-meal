/**
 * Burger ("stack" builder) — geometry and state.
 *
 * Geometry: a layer is drawn so that its `base` line sits on the current
 * stack level; the level then rises by `stack_height` (assets/README). All
 * numbers are pack units (canvas_width wide).
 *
 * State: the burger is its ordered list of layers (asset keys, bottom → top).
 * Customer mode inserts new ingredients at the builder's `auto_stack_order`
 * position; presets and training recipes keep their exact order.
 */
import type { Catalog } from "./catalog";
import { ingredientAssets, layerCategory } from "./catalog";
import type { Builder, Ingredient } from "./types";

/* ------------------------------------------------------------------ geometry */

export interface StackLayerMeta {
  height: number;
  base: number;
  stack_height: number;
}

export interface Placement {
  index: number;
  /** Distance from the stack floor to the layer's bottom edge (can be < 0). */
  bottom: number;
  height: number;
}

export interface StackGeometry {
  placements: Placement[];
  /** Final stack level (sum of stack_height). */
  level: number;
  /** Lowest point any layer reaches (≤ 0). */
  minBottom: number;
  /** Highest point any layer reaches. */
  maxTop: number;
}

export function stackGeometry(layers: readonly StackLayerMeta[]): StackGeometry {
  let level = 0;
  let minBottom = 0;
  let maxTop = 0;
  const placements = layers.map((l, index) => {
    const bottom = level - (l.height - l.base);
    minBottom = Math.min(minBottom, bottom);
    maxTop = Math.max(maxTop, bottom + l.height);
    level += l.stack_height;
    return { index, bottom, height: l.height };
  });
  return { placements, level, minBottom, maxTop };
}

/**
 * Real-world height for the height meter and fun titles. A pack is drawn
 * `canvas_width` units wide ≈ one bun (≈ 11 cm), so a Classic is ≈ 9 cm.
 */
export const BUN_DIAMETER_CM = 11;

export function stackHeightCm(level: number, canvasWidth = 400, bunCm = BUN_DIAMETER_CM): number {
  return Math.round((level * bunCm * 10) / canvasWidth) / 10;
}

/* --------------------------------------------------------------------- state */

export interface Layer {
  /** Stable id for animation keys; unique within a burger. */
  id: number;
  asset: string;
}

export interface BurgerState {
  kind: "stack";
  builder: string;
  layers: Layer[];
  seq: number;
  /** Doneness for proteins that offer it (e.g. "medium"). */
  doneness?: string;
}

export function emptyBurger(builder = "burger"): BurgerState {
  return { kind: "stack", builder, layers: [], seq: 0 };
}

export function fromLayers(assets: readonly string[], builder = "burger"): BurgerState {
  return {
    kind: "stack",
    builder,
    layers: assets.map((asset, i) => ({ id: i + 1, asset })),
    seq: assets.length,
  };
}

export const assetsOf = (s: BurgerState): string[] => s.layers.map((l) => l.asset);

/** Rank of an asset in the builder's auto_stack_order ("veg:lettuce" = category:key). */
export function autoRank(cat: Catalog, builder: Builder, asset: string): number {
  const order = builder.auto_stack_order ?? ["bun_bottom", "sauce", "protein", "cheese", "extra", "veg", "bun_top"];
  const category = layerCategory(cat, asset);
  const key = cat.byAsset.get(asset)?.ingredient.key ?? asset;
  const exact = order.findIndex((r) => r.includes(":") && r === `${category}:${key}`);
  if (exact >= 0) return exact;
  const byCat = order.findIndex((r) => r === category);
  if (byCat >= 0) return byCat;
  // Unknown: just under the top bun.
  const top = order.indexOf("bun_top");
  return top >= 0 ? top - 0.5 : order.length;
}

/** Sort layers by auto order (stable). */
export function autoOrder(cat: Catalog, builder: Builder, s: BurgerState): BurgerState {
  const ranked = s.layers.map((l, i) => ({ l, i, r: autoRank(cat, builder, l.asset) }));
  ranked.sort((a, b) => a.r - b.r || a.i - b.i);
  return { ...s, layers: ranked.map((x) => x.l) };
}

function insertRanked(cat: Catalog, builder: Builder, s: BurgerState, asset: string): BurgerState {
  const rank = autoRank(cat, builder, asset);
  let at = 0;
  s.layers.forEach((l, i) => {
    if (autoRank(cat, builder, l.asset) <= rank) at = i + 1;
  });
  const seq = s.seq + 1;
  const layers = [...s.layers];
  layers.splice(at, 0, { id: seq, asset });
  return { ...s, layers, seq };
}

/**
 * Add one portion of an ingredient. Buns replace the current bun (both halves).
 * Returns the new state; `added` lists the new layer ids (for animations).
 */
export function addIngredient(
  cat: Catalog,
  builder: Builder,
  s: BurgerState,
  ing: Ingredient,
): BurgerState {
  const parts = ingredientAssets(ing);
  if (parts.bottom || parts.top) {
    let next: BurgerState = {
      ...s,
      layers: s.layers.filter((l) => {
        const role = cat.byAsset.get(l.asset)?.role;
        return role !== "bun_bottom" && role !== "bun_top";
      }),
    };
    if (parts.bottom) next = insertRanked(cat, builder, next, parts.bottom);
    if (parts.top) next = insertRanked(cat, builder, next, parts.top);
    return next;
  }
  return insertRanked(cat, builder, s, parts.single!);
}

/** Remove every layer of an ingredient (tapping a selected option again). */
export function removeIngredient(cat: Catalog, s: BurgerState, ingredientKey: string): BurgerState {
  return { ...s, layers: s.layers.filter((l) => cat.byAsset.get(l.asset)?.ingredient.key !== ingredientKey) };
}

/** Remove one layer by id (long-press on the stage). */
export function removeLayer(s: BurgerState, id: number): BurgerState {
  return { ...s, layers: s.layers.filter((l) => l.id !== id) };
}

/** Move a layer to a new index (drag to reorder). */
export function moveLayer(s: BurgerState, from: number, to: number): BurgerState {
  if (from < 0 || from >= s.layers.length) return s;
  const layers = [...s.layers];
  const [l] = layers.splice(from, 1);
  layers.splice(Math.max(0, Math.min(to, layers.length)), 0, l);
  return { ...s, layers };
}

export function setDoneness(s: BurgerState, doneness: string | undefined): BurgerState {
  return { ...s, doneness };
}

/** How many layers of each ingredient key the burger has. */
export function ingredientCounts(cat: Catalog, s: BurgerState): Map<string, number> {
  const counts = new Map<string, number>();
  for (const l of s.layers) {
    const ref = cat.byAsset.get(l.asset);
    if (!ref || ref.role === "bun_top") continue; // a bun counts once
    counts.set(ref.ingredient.key, (counts.get(ref.ingredient.key) ?? 0) + 1);
  }
  return counts;
}

export function proteinLayers(cat: Catalog, s: BurgerState): Layer[] {
  return s.layers.filter((l) => layerCategory(cat, l.asset) === "protein");
}

export function proteinCount(cat: Catalog, s: BurgerState): number {
  return proteinLayers(cat, s).length;
}

/**
 * Single / double / triple: repeat the main protein (right above the last
 * protein layer) or remove extra protein layers from the top.
 */
export function setProteinCount(cat: Catalog, builder: Builder, s: BurgerState, n: number): BurgerState {
  const proteins = proteinLayers(cat, s);
  if (proteins.length === 0 || n < 1) return s;
  const range = builder.steps.find((st) => st.count)?.count;
  if (range) n = Math.max(range.min, Math.min(range.max, n));
  if (n < proteins.length) {
    const drop = new Set(proteins.slice(n).map((l) => l.id));
    return { ...s, layers: s.layers.filter((l) => !drop.has(l.id)) };
  }
  let next = s;
  const main = proteins[0].asset;
  for (let i = proteins.length; i < n; i++) {
    const lastIdx = next.layers.map((l) => layerCategory(cat, l.asset)).lastIndexOf("protein");
    const seq = next.seq + 1;
    const layers = [...next.layers];
    layers.splice(lastIdx + 1, 0, { id: seq, asset: main });
    next = { ...next, layers, seq };
  }
  return next;
}

/** Layers on the burger that belong to a builder step (via its categories). */
export function stepIngredientKeys(cat: Catalog, s: BurgerState, categories: readonly string[]): string[] {
  const keys: string[] = [];
  for (const l of s.layers) {
    const ref = cat.byAsset.get(l.asset);
    if (!ref || ref.role === "bun_top") continue;
    if (categories.includes(ref.ingredient.category)) keys.push(ref.ingredient.key);
  }
  return keys;
}

export type StackIssue =
  | { kind: "missing"; step: string }
  | { kind: "too_many"; step: string; max: number; count: number };

/** Check min/max per step (protein uses `count.max` for repeats). */
export function validateBurger(cat: Catalog, builder: Builder, s: BurgerState): StackIssue[] {
  const issues: StackIssue[] = [];
  for (const step of builder.steps) {
    if (!step.categories) continue;
    const keys = stepIngredientKeys(cat, s, step.categories);
    const distinct = new Set(keys).size;
    const min = step.min ?? 0;
    if (keys.length < min) issues.push({ kind: "missing", step: step.key });
    const max = step.count ? step.count.max : (step.max ?? Infinity);
    const count = step.count ? keys.length : step.max === 1 ? distinct : keys.length;
    if (count > max) issues.push({ kind: "too_many", step: step.key, max, count });
  }
  return issues;
}

/** Height in pack units and cm, ignoring stage art (board, wrapping). */
export function burgerHeight(cat: Catalog, s: BurgerState): { level: number; cm: number } {
  let level = 0;
  for (const l of s.layers) {
    const meta = cat.manifest.burger[l.asset];
    if (!meta || meta.category === "stage") continue;
    level += meta.stack_height;
  }
  return { level, cm: stackHeightCm(level, cat.manifest.canvas_width) };
}

/** Items for rule expressions: one per layer (buns once). */
export function burgerItems(cat: Catalog, s: BurgerState) {
  const items: { key: string; asset: string; category: string }[] = [];
  for (const l of s.layers) {
    const ref = cat.byAsset.get(l.asset);
    if (ref?.role === "bun_top") continue;
    items.push({
      key: ref?.ingredient.key ?? l.asset,
      asset: l.asset,
      category: ref?.ingredient.category ?? layerCategory(cat, l.asset),
    });
  }
  return items;
}

/* ---------------------------------------------------- customer selection */

/** The builder step an ingredient belongs to (by category). */
export function stepFor(builder: Builder, ing: Ingredient) {
  return builder.steps.find((st) => st.categories?.includes(ing.category));
}

export function isSelected(cat: Catalog, s: BurgerState, ing: Ingredient): boolean {
  return s.layers.some((l) => cat.byAsset.get(l.asset)?.ingredient.key === ing.key);
}

export type SelectResult =
  | { ok: true; state: BurgerState; change: "added" | "removed" | "replaced" | "kept" }
  | { ok: false; state: BurgerState; reason: "max"; max: number; step: string };

/**
 * Customer-mode tap on an ingredient. Enforces the builder's rules so a burger
 * can never grow without limit:
 *  - single-choice steps (max 1: bun, protein) replace the current choice; the
 *    protein keeps its single/double/triple count; a required choice cannot be
 *    removed by tapping it again;
 *  - multi-choice steps toggle the ingredient (each at most once) up to `max`
 *    different ingredients.
 * Training mode uses `addIngredient` directly (free placement, any quantity).
 */
export function selectIngredient(cat: Catalog, builder: Builder, s: BurgerState, ing: Ingredient): SelectResult {
  const step = stepFor(builder, ing);
  const selected = isSelected(cat, s, ing);
  const max = step?.max ?? Infinity;
  const required = (step?.min ?? 0) >= 1;

  if (step && max === 1) {
    if (selected) {
      if (required) return { ok: true, state: s, change: "kept" };
      return { ok: true, state: removeIngredient(cat, s, ing.key), change: "removed" };
    }
    const count = step.count ? Math.max(1, proteinLayers(cat, s).length) : 1;
    const others = new Set(
      cat.data.ingredients.filter((i) => i.key !== ing.key && step.categories!.includes(i.category)).map((i) => i.key),
    );
    const hadOther = s.layers.some((l) => others.has(cat.byAsset.get(l.asset)?.ingredient.key ?? ""));
    let next: BurgerState = {
      ...s,
      layers: s.layers.filter((l) => !others.has(cat.byAsset.get(l.asset)?.ingredient.key ?? "")),
    };
    next = addIngredient(cat, builder, next, ing);
    if (step.count && count > 1) next = setProteinCount(cat, builder, next, count);
    return { ok: true, state: next, change: hadOther ? "replaced" : "added" };
  }

  if (selected) return { ok: true, state: removeIngredient(cat, s, ing.key), change: "removed" };
  if (step) {
    const distinct = new Set(stepIngredientKeys(cat, s, step.categories!)).size;
    if (distinct >= max) return { ok: false, state: s, reason: "max", max, step: step.key };
  }
  return { ok: true, state: addIngredient(cat, builder, s, ing), change: "added" };
}

/** A fresh burger with each step's defaults (e.g. sesame bun, beef, lettuce + tomato). */
export function defaultBurger(cat: Catalog, builder: Builder): BurgerState {
  let s = emptyBurger(builder.key);
  for (const step of builder.steps) {
    for (const key of step.default ?? []) {
      const ing = cat.ingredients.get(key);
      if (!ing || ing.hidden) continue;
      const r = selectIngredient(cat, builder, s, ing);
      s = r.state;
    }
  }
  return s;
}
