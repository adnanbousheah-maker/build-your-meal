/**
 * Rush hour: a deterministic queue of orders (same seed → same orders) drawn
 * from the trainee's recipes, each with 0–2 modifiers such as "no onion".
 */
import type { RushModifier, Training, TrainingRecipe } from "../types";
import { pickOne, rng } from "../random";

export interface RushOrder {
  n: number;
  recipe: TrainingRecipe;
  /** The recipe with modifiers applied: what the trainee must build. */
  target: TrainingRecipe;
  modifiers: RushModifier[];
  seconds: number;
}

/** Can this modifier change this recipe? */
export function applies(mod: RushModifier, recipe: TrainingRecipe): boolean {
  const layers = recipe.layers ?? [];
  const steps = recipe.steps ?? [];
  if (mod.remove?.length) return mod.remove.some((a) => layers.some((l) => l.asset === a));
  if (mod.add?.length) return mod.add.every((x) => !x.after || layers.some((l) => l.asset === x.after)) && layers.length > 0;
  if (mod.set) {
    return Object.keys(mod.set).every((k) => steps.some((s) => s.do === "add" && s.item === k));
  }
  return false;
}

export function applyModifiers(recipe: TrainingRecipe, mods: readonly RushModifier[]): TrainingRecipe {
  let layers = recipe.layers ? recipe.layers.map((l) => ({ ...l })) : undefined;
  let steps = recipe.steps ? recipe.steps.map((s) => ({ ...s })) : undefined;
  for (const mod of mods) {
    if (layers && mod.remove) layers = layers.filter((l) => !mod.remove!.includes(l.asset));
    if (layers && mod.add) {
      for (const add of mod.add) {
        const at = add.after ? layers.findIndex((l) => l.asset === add.after) : -1;
        if (at >= 0 && layers[at].asset === add.asset) layers[at] = { ...layers[at], qty: layers[at].qty + 1 };
        else if (at >= 0) layers.splice(at + 1, 0, { asset: add.asset, qty: 1 });
        else layers.splice(Math.max(0, layers.length - 1), 0, { asset: add.asset, qty: 1 });
      }
    }
    if (steps && mod.set) {
      for (const [item, level] of Object.entries(mod.set)) {
        steps = steps.map((s) => (s.do === "add" && s.item === item ? { ...s, level } : s));
      }
    }
  }
  return { ...recipe, ...(layers ? { layers } : {}), ...(steps ? { steps } : {}) };
}

export function generateRush(
  training: Training,
  recipeKeys: readonly string[],
  seed: number,
  opts: { orders?: number; secondsPerOrder?: number; startNumber?: number } = {},
): RushOrder[] {
  const level = training.levels.find((l) => l.key === "rush");
  const count = opts.orders ?? level?.orders ?? 5;
  const seconds = opts.secondsPerOrder ?? level?.seconds_per_order ?? 45;
  const pool = training.recipes.filter((r) => recipeKeys.includes(r.key));
  const r = rng(seed);
  const out: RushOrder[] = [];
  for (let i = 0; i < count && pool.length; i++) {
    const recipe = pickOne(r, pool)!;
    const options = training.rush_modifiers.filter((m) => applies(m, recipe));
    const mods: RushModifier[] = [];
    const want = r() < 0.6 ? (r() < 0.3 ? 2 : 1) : 0;
    for (let k = 0; k < want && options.length; k++) {
      const m = options.splice(Math.floor(r() * options.length), 1)[0];
      mods.push(m);
    }
    out.push({ n: (opts.startNumber ?? 1) + i, recipe, target: applyModifiers(recipe, mods), modifiers: mods, seconds });
  }
  return out;
}
