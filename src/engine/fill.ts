/**
 * Drink ("fill" builder). The customer picks a base drink (a preset), then
 * extras per step (syrups, extra shots, toppings) and an ice level. The glass
 * contents are derived: syrups at the bottom, the base, extra shots on top,
 * clamped to the vessel's capacity.
 */
import type { Catalog } from "./catalog";
import { vesselFor } from "./catalog";
import type { Builder, BuilderStep, DrinkPreset } from "./types";

export interface Fill {
  liquid: string;
  ml: number;
}

export interface DrinkState {
  kind: "fill";
  builder: string;
  /** drink_presets key */
  base: string | null;
  ice: string;
  /** stepKey → chosen liquids / toppings (an item may repeat, e.g. 2 shots). */
  extras: Record<string, string[]>;
}

export const ICE_CUBES: Record<string, number> = { none: 0, less: 3, light: 3, normal: 6, extra: 8 };

export function emptyDrink(builder = "drink"): DrinkState {
  return { kind: "fill", builder, base: null, ice: "normal", extras: {} };
}

export function pickBase(s: DrinkState, presetKey: string, preset: DrinkPreset | undefined): DrinkState {
  return { ...s, base: presetKey, ice: preset?.ice ?? s.ice, extras: {} };
}

export function setIce(s: DrinkState, level: string): DrinkState {
  return { ...s, ice: level };
}

/** Steps that apply to the current base (`only_for`). */
export function activeSteps(builder: Builder, s: DrinkState): BuilderStep[] {
  return builder.steps.filter((st) => !st.only_for || (s.base !== null && st.only_for.includes(s.base)));
}

export function stepItems(step: BuilderStep): string[] {
  return step.liquids ?? step.toppings ?? [];
}

/**
 * Toggle an extra. Steps whose items are all one liquid (extra shots) add
 * repeats up to `max`; other steps toggle distinct items up to `max`.
 */
export function toggleExtra(s: DrinkState, step: BuilderStep, item: string): DrinkState {
  const cur = s.extras[step.key] ?? [];
  const max = step.max ?? Infinity;
  const repeatable = stepItems(step).length === 1;
  let next: string[];
  if (repeatable) next = cur.length < max ? [...cur, item] : [];
  else if (cur.includes(item)) next = cur.filter((x) => x !== item);
  else next = cur.length < max ? [...cur, item] : cur;
  return { ...s, extras: { ...s.extras, [step.key]: next } };
}

export function setExtraCount(s: DrinkState, step: BuilderStep, item: string, n: number): DrinkState {
  const max = step.max ?? Infinity;
  const k = Math.max(0, Math.min(n, max));
  return { ...s, extras: { ...s.extras, [step.key]: Array.from({ length: k }, () => item) } };
}

function stepMl(cat: Catalog, liquid: string): number {
  return cat.manifest.drink[liquid]?.step_ml ?? 30;
}

function merge(fills: Fill[]): Fill[] {
  const out: Fill[] = [];
  for (const f of fills) {
    if (f.ml <= 0) continue;
    const last = out[out.length - 1];
    if (last && last.liquid === f.liquid) last.ml += f.ml;
    else out.push({ ...f });
  }
  return out;
}

/** Pour into existing fills without overflowing. */
export function pour(fills: readonly Fill[], liquid: string, ml: number, capacity: number): Fill[] {
  const used = fills.reduce((a, f) => a + f.ml, 0);
  const amount = Math.max(0, Math.min(ml, capacity - used));
  return merge([...fills, { liquid, ml: amount }]);
}

export function totalMl(fills: readonly Fill[]): number {
  return fills.reduce((a, f) => a + f.ml, 0);
}

/** What's in the glass, bottom → top, and what's on top of it. */
export function drinkContents(cat: Catalog, builder: Builder, s: DrinkState) {
  const capacity = vesselFor(cat.manifest, builder.vessel)?.capacity ?? 400;
  const preset = s.base ? cat.data.drink_presets[s.base] : undefined;
  const steps = activeSteps(builder, s);
  // Syrups and purées sink to the bottom; shots and other liquids float on top.
  const sinks = (liquid: string) => cat.manifest.drink[liquid]?.kind === "syrup";
  const liquidsAt = (where: "bottom" | "top") =>
    steps
      .filter((st) => st.liquids)
      .flatMap((st) => (s.extras[st.key] ?? []).filter((l) => sinks(l) === (where === "bottom")));

  let fills: Fill[] = [];
  for (const l of liquidsAt("bottom")) fills = pour(fills, l, stepMl(cat, l), capacity);
  for (const [l, ml] of preset?.fills ?? []) fills = pour(fills, l, ml, capacity);
  for (const l of liquidsAt("top")) fills = pour(fills, l, stepMl(cat, l), capacity);

  const toppings = [
    ...(preset?.toppings ?? []),
    ...steps.filter((st) => st.toppings).flatMap((st) => s.extras[st.key] ?? []),
  ];
  return {
    fills,
    ml: totalMl(fills),
    capacity,
    level: capacity ? totalMl(fills) / capacity : 0,
    ice: s.ice,
    iceCubes: ICE_CUBES[s.ice] ?? 0,
    toppings: [...new Set(toppings)],
  };
}

/** Items for rule expressions (liquids and toppings). */
export function drinkItems(cat: Catalog, builder: Builder, s: DrinkState) {
  const c = drinkContents(cat, builder, s);
  return [
    ...c.fills.map((f) => ({ key: f.liquid, asset: f.liquid, category: "liquid", ml: f.ml })),
    ...c.toppings.map((t) => ({ key: t, asset: t, category: "topping", ml: 0 })),
  ];
}
