/** "Surprise me": a random but sensible burger, reproducible from a seed. */
import type { Catalog } from "./catalog";
import { stackBuilder } from "./catalog";
import { pickOne, pickSome, rng } from "./random";
import { addIngredient, emptyBurger, setProteinCount, type BurgerState } from "./stack";

const RANGES: Record<string, [number, number]> = {
  bun: [1, 1],
  protein: [1, 1],
  cheese: [0, 2],
  veg: [1, 4],
  sauce: [1, 2],
  extra: [0, 1],
};

export function surpriseBurger(cat: Catalog, seed: number): BurgerState {
  const builder = stackBuilder(cat.data);
  if (!builder) return emptyBurger();
  const r = rng(seed);
  let s = emptyBurger(builder.key);
  for (const step of builder.steps) {
    if (!step.categories) continue;
    const options = cat.data.ingredients.filter((i) => !i.hidden && step.categories!.includes(i.category));
    const [min, max] = RANGES[step.key] ?? [step.min ?? 0, Math.min(step.max ?? 1, 2)];
    const lo = Math.max(min, step.min ?? 0);
    const hi = Math.max(lo, Math.min(max, step.max ?? max));
    const picks = hi <= 1 ? (lo === 1 || r() < 0.5 ? [pickOne(r, options)] : []) : pickSome(r, options, lo, hi);
    for (const ing of picks) if (ing) s = addIngredient(cat, builder, s, ing);
    if (step.count && r() < 0.35) s = setProteinCount(cat, builder, s, 2);
  }
  return s;
}
