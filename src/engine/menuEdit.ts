/**
 * Pure helpers behind the menu editors (ingredients, builder steps, combos,
 * sides). Each returns new data; the store validates it with the schema.
 */
import type { Builder, BuilderStep, Combo, I18nText, Ingredient, RestaurantData, Side } from "./types";

/* ------------------------------------------------------------------ keys */

/** Key from an English name: "Smoked Gouda!" → "smoked_gouda_x3k9" (unique among `taken`). */
export function slugKey(text: string, taken: Iterable<string>, rand: () => number = Math.random): string {
  const used = new Set(taken);
  const base =
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 24) || "item";
  for (let i = 0; i < 50; i++) {
    const suffix = Math.floor(rand() * 36 ** 4)
      .toString(36)
      .padStart(4, "0");
    const key = `${base}_${suffix}`;
    if (!used.has(key)) return key;
  }
  let n = 2;
  while (used.has(`${base}_${n}`)) n++;
  return `${base}_${n}`;
}

/* ----------------------------------------------------------- ingredients */

export const isBunIngredient = (ing: Pick<Ingredient, "asset_top" | "asset_bottom">) => Boolean(ing.asset_top || ing.asset_bottom);

/** Every asset key an ingredient draws (bun: bottom + top). */
export function ingredientAssetKeys(ing: Ingredient): string[] {
  if (isBunIngredient(ing)) return [ing.asset_bottom, ing.asset_top].filter((x): x is string => Boolean(x));
  return [ing.asset ?? ing.key];
}

/** Categories that hold buns (two-layer ingredients). */
export function bunCategories(data: RestaurantData): string[] {
  return [...new Set(data.ingredients.filter(isBunIngredient).map((i) => i.category))];
}

/** A new ingredient drawn from its own asset keys (images come from overrides). */
export function newIngredient(input: { key: string; category: string; name: I18nText; price: number; bun: boolean }): Ingredient {
  const base = { key: input.key, category: input.category, name: input.name, price: Math.max(0, Math.round(input.price)) };
  return input.bun
    ? { ...base, asset_bottom: `custom_${input.key}_bottom`, asset_top: `custom_${input.key}_top` }
    : { ...base, asset: `custom_${input.key}` };
}

export function upsertIngredient(data: RestaurantData, ing: Ingredient): RestaurantData {
  const i = data.ingredients.findIndex((x) => x.key === ing.key);
  const ingredients = [...data.ingredients];
  if (i >= 0) ingredients[i] = ing;
  else ingredients.push(ing);
  return { ...data, ingredients };
}

export interface IngredientUsage {
  presets: I18nText[];
  recipes: I18nText[];
  steps: I18nText[];
}

/** Where an ingredient is used (it can't be deleted while it is). */
export function ingredientUsage(data: RestaurantData, key: string): IngredientUsage {
  const ing = data.ingredients.find((i) => i.key === key);
  if (!ing) return { presets: [], recipes: [], steps: [] };
  const assets = new Set(ingredientAssetKeys(ing));
  return {
    presets: data.presets.filter((p) => p.layers.some((a) => assets.has(a))).map((p) => p.name),
    recipes: data.training.recipes.filter((r) => (r.layers ?? []).some((l) => assets.has(l.asset))).map((r) => r.name),
    steps: data.builders.flatMap((b) => b.steps).filter((s) => (s.default ?? []).includes(key)).map((s) => s.title),
  };
}

export const isUsed = (u: IngredientUsage) => u.presets.length + u.recipes.length + u.steps.length > 0;

export function deleteIngredient(data: RestaurantData, key: string): RestaurantData {
  return { ...data, ingredients: data.ingredients.filter((i) => i.key !== key) };
}

/** The stack builder's step that offers a category. */
export function stepForCategory(builder: Builder | undefined, category: string): BuilderStep | undefined {
  return builder?.steps.find((s) => s.categories?.includes(category));
}

/** Ingredients grouped by the step that offers them (builder order); orphans last. */
export function groupIngredients(data: RestaurantData): { step: BuilderStep | null; items: Ingredient[] }[] {
  const builder = data.builders.find((b) => b.kind === "stack");
  const groups: { step: BuilderStep | null; items: Ingredient[] }[] = [];
  const seen = new Set<string>();
  for (const step of builder?.steps ?? []) {
    if (!step.categories) continue;
    const items = data.ingredients.filter((i) => step.categories!.includes(i.category) && !seen.has(i.key));
    items.forEach((i) => seen.add(i.key));
    groups.push({ step, items });
  }
  const rest = data.ingredients.filter((i) => !seen.has(i.key));
  if (rest.length) groups.push({ step: null, items: rest });
  return groups;
}

/* ----------------------------------------------------------------- steps */

/** Steps that must be exactly one choice (bun, protein with a count). */
export function isSingleChoice(data: RestaurantData, step: BuilderStep): boolean {
  if (step.count) return true;
  const buns = bunCategories(data);
  return Boolean(step.categories?.some((c) => buns.includes(c)));
}

export const MAX_STEP_ITEMS = 12;

/** Valid (min, max) for a step: single-choice steps are 1/1, others 0 ≤ min ≤ max, 1 ≤ max. */
export function normalizeRule(single: boolean, min: number, max: number): { min: number; max: number } {
  if (single) return { min: 1, max: 1 };
  const mx = Math.max(1, Math.min(MAX_STEP_ITEMS, Math.round(max)));
  const mn = Math.max(0, Math.min(mx, Math.round(min)));
  return { min: mn, max: mx };
}

function mapStep(data: RestaurantData, builderKey: string, stepKey: string, fn: (s: BuilderStep) => BuilderStep): RestaurantData {
  return {
    ...data,
    builders: data.builders.map((b) => (b.key !== builderKey ? b : { ...b, steps: b.steps.map((s) => (s.key === stepKey ? fn(s) : s)) })),
  };
}

export function updateStep(data: RestaurantData, builderKey: string, stepKey: string, patch: Partial<Pick<BuilderStep, "title">>): RestaurantData {
  return mapStep(data, builderKey, stepKey, (s) => ({ ...s, ...patch }));
}

export function setStepRule(data: RestaurantData, builderKey: string, stepKey: string, min: number, max: number): RestaurantData {
  return mapStep(data, builderKey, stepKey, (s) => {
    const r = normalizeRule(isSingleChoice(data, s), min, max);
    // Keep defaults within the new maximum.
    const defaults = s.default ? s.default.slice(0, r.max) : undefined;
    return { ...s, min: r.min, max: r.max, ...(defaults ? { default: defaults } : {}) };
  });
}

/** Protein portions (single / double / triple): 1 … number of labels. */
export function setCountMax(data: RestaurantData, builderKey: string, stepKey: string, n: number): RestaurantData {
  return mapStep(data, builderKey, stepKey, (s) => {
    if (!s.count) return s;
    const max = Math.max(1, Math.min(s.count.labels.ar.length, Math.round(n)));
    return { ...s, count: { ...s.count, min: 1, max } };
  });
}

/** A step's pre-selected ingredients: only its own, visible ones, capped at its max. */
export function setStepDefaults(data: RestaurantData, builderKey: string, stepKey: string, keys: readonly string[]): RestaurantData {
  return mapStep(data, builderKey, stepKey, (s) => {
    const own = keys.filter((k) => {
      const ing = data.ingredients.find((i) => i.key === k);
      return ing && !ing.hidden && s.categories?.includes(ing.category);
    });
    const max = isSingleChoice(data, s) ? 1 : (s.max ?? 1);
    return { ...s, default: [...new Set(own)].slice(-max) };
  });
}

/** Move a step up (-1) or down (+1). */
export function moveStep(data: RestaurantData, builderKey: string, index: number, delta: -1 | 1): RestaurantData {
  return {
    ...data,
    builders: data.builders.map((b) => {
      if (b.key !== builderKey) return b;
      const to = index + delta;
      if (index < 0 || index >= b.steps.length || to < 0 || to >= b.steps.length) return b;
      const steps = [...b.steps];
      [steps[index], steps[to]] = [steps[to]!, steps[index]!];
      return { ...b, steps };
    }),
  };
}

export function updateBuilder(data: RestaurantData, builderKey: string, patch: Partial<Pick<Builder, "name" | "base_price">>): RestaurantData {
  return { ...data, builders: data.builders.map((b) => (b.key === builderKey ? { ...b, ...patch } : b)) };
}

/* -------------------------------------------------------- combos + sides */

export function upsertCombo(data: RestaurantData, combo: Combo): RestaurantData {
  const exists = data.combos.some((c) => c.key === combo.key);
  return { ...data, combos: exists ? data.combos.map((c) => (c.key === combo.key ? combo : c)) : [...data.combos, combo] };
}

export function deleteCombo(data: RestaurantData, key: string): RestaurantData {
  return { ...data, combos: data.combos.filter((c) => c.key !== key) };
}

export function upsertSide(data: RestaurantData, side: Side): RestaurantData {
  const exists = data.sides.some((s) => s.key === side.key);
  return { ...data, sides: exists ? data.sides.map((s) => (s.key === side.key ? side : s)) : [...data.sides, side] };
}

export function deleteSide(data: RestaurantData, key: string): RestaurantData {
  return { ...data, sides: data.sides.filter((s) => s.key !== key) };
}

/* --------------------------------------------------------------- photos */

/**
 * Where an uploaded layer rests, from its per-row opaque coverage (0–1, top
 * to bottom): `base` = the row under the solid body (drips hang below it),
 * `stack` = 80% of the body's thickness so layers press together. Photos
 * without transparency fall back to fixed proportions. Values in rows.
 */
export function photoGeometry(coverage: readonly number[], hasAlpha: boolean): { base: number; stack: number } {
  const h = coverage.length;
  const fallback = { base: Math.round(h * 0.92), stack: Math.round(h * 0.7) };
  if (!hasAlpha || h === 0) return fallback;
  const peak = Math.max(...coverage);
  if (peak <= 0) return fallback;
  let top = -1;
  let bottom = -1;
  coverage.forEach((c, i) => {
    if (c >= peak * 0.55) {
      if (top < 0) top = i;
      bottom = i;
    }
  });
  const base = Math.min(h, bottom + 1);
  const stack = Math.max(Math.min(4, base), Math.min(base, Math.round((base - top) * 0.8)));
  return { base, stack };
}

/** Clamp edited geometry: 0 < stack ≤ base ≤ height (all in pack units). */
export function clampGeometry(height: number, base: number, stack: number, minGap = 2): { base: number; stack_height: number } {
  const b = Math.max(minGap, Math.min(height, Math.round(base)));
  const s = Math.max(1, Math.min(b, Math.round(stack)));
  return { base: b, stack_height: s };
}
