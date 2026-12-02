/**
 * Pricing. Everything is an integer in the currency's minor unit; formatting
 * happens only at the UI edge. The same functions would re-price orders on a
 * server, so the client total is never trusted.
 *
 * Burger: base_price + each ingredient's price per layer (a bun once) + the
 * first protein is included, every further protein costs its extra_price.
 * Drink: preset price (or base_price) + price_each per extra.
 * Meal combos add their price; a combo that opens the drink builder includes
 * the drink's base (its extras are still charged).
 */
import type { Catalog } from "./catalog";
import { getBuilder } from "./catalog";
import type { DrinkState } from "./fill";
import { activeSteps } from "./fill";
import type { BurgerState } from "./stack";
import type { I18nText } from "./types";

export interface PriceLine {
  kind: "base" | "ingredient" | "extra_protein" | "extra" | "combo" | "side";
  key: string;
  name: I18nText;
  qty: number;
  unit: number;
  total: number;
}

export interface Priced {
  lines: PriceLine[];
  subtotal: number;
}

const sum = (lines: PriceLine[]) => lines.reduce((a, l) => a + l.total, 0);

export function priceBurger(cat: Catalog, s: BurgerState): Priced {
  const builder = getBuilder(cat.data, s.builder);
  const lines: PriceLine[] = [];
  if (builder) {
    lines.push({ kind: "base", key: builder.key, name: builder.name, qty: 1, unit: builder.base_price, total: builder.base_price });
  }
  const perIngredient = new Map<string, number>();
  let proteinsSeen = 0;
  const extraProtein = new Map<string, number>();
  for (const l of s.layers) {
    const ref = cat.byAsset.get(l.asset);
    if (!ref || ref.role === "bun_top") continue;
    const ing = ref.ingredient;
    if (ing.category === "protein") {
      proteinsSeen += 1;
      if (proteinsSeen > 1) {
        extraProtein.set(ing.key, (extraProtein.get(ing.key) ?? 0) + 1);
        continue;
      }
    }
    perIngredient.set(ing.key, (perIngredient.get(ing.key) ?? 0) + 1);
  }
  for (const [key, qty] of perIngredient) {
    const ing = cat.ingredients.get(key)!;
    if (ing.price === 0) continue;
    lines.push({ kind: "ingredient", key, name: ing.name, qty, unit: ing.price, total: ing.price * qty });
  }
  for (const [key, qty] of extraProtein) {
    const ing = cat.ingredients.get(key)!;
    const unit = ing.extra_price ?? ing.price;
    lines.push({ kind: "extra_protein", key, name: ing.name, qty, unit, total: unit * qty });
  }
  return { lines, subtotal: sum(lines) };
}

/** Price of a burger preset (asset layers) — for "most ordered" cards. */
export function presetPrice(cat: Catalog, layers: readonly string[], builder = "burger"): number {
  return priceBurger(cat, {
    kind: "stack",
    builder,
    layers: layers.map((asset, i) => ({ id: i + 1, asset })),
    seq: layers.length,
  }).subtotal;
}

export function priceDrink(cat: Catalog, s: DrinkState, opts: { baseIncluded?: boolean } = {}): Priced {
  const builder = getBuilder(cat.data, s.builder);
  const lines: PriceLine[] = [];
  if (!builder) return { lines, subtotal: 0 };
  const preset = s.base ? cat.data.drink_presets[s.base] : undefined;
  if (!opts.baseIncluded) {
    const unit = preset?.price ?? builder.base_price;
    lines.push({ kind: "base", key: s.base ?? builder.key, name: preset?.name ?? builder.name, qty: 1, unit, total: unit });
  }
  for (const step of activeSteps(builder, s)) {
    const items = s.extras[step.key] ?? [];
    if (!items.length || !step.price_each) continue;
    const counts = new Map<string, number>();
    for (const it of items) counts.set(it, (counts.get(it) ?? 0) + 1);
    for (const [item, qty] of counts) {
      const meta = cat.manifest.drink[item];
      lines.push({
        kind: "extra",
        key: `${step.key}:${item}`,
        name: meta?.name ?? { ar: item, en: item },
        qty,
        unit: step.price_each,
        total: step.price_each * qty,
      });
    }
  }
  return { lines, subtotal: sum(lines) };
}

/* ---------------------------------------------------------------------- cart */

export type CartItem =
  | {
      id: string;
      type: "burger";
      state: BurgerState;
      qty: number;
      /** combos[].key when made a meal */
      combo?: string | null;
      /** the drink built for a combo with opens_builder */
      comboDrink?: DrinkState | null;
      name?: string;
    }
  | { id: string; type: "drink"; state: DrinkState; qty: number }
  | { id: string; type: "side"; key: string; qty: number };

export interface PricedItem extends Priced {
  unit: number;
  total: number;
}

export function priceItem(cat: Catalog, item: CartItem): PricedItem {
  let p: Priced;
  if (item.type === "burger") {
    const b = priceBurger(cat, item.state);
    const lines = [...b.lines];
    const combo = item.combo ? cat.data.combos.find((c) => c.key === item.combo) : undefined;
    if (combo) {
      lines.push({ kind: "combo", key: combo.key, name: combo.name, qty: 1, unit: combo.price, total: combo.price });
      if (combo.opens_builder && item.comboDrink) {
        lines.push(...priceDrink(cat, item.comboDrink, { baseIncluded: true }).lines);
      }
    }
    p = { lines, subtotal: sum(lines) };
  } else if (item.type === "drink") {
    p = priceDrink(cat, item.state);
  } else {
    const side = cat.data.sides.find((x) => x.key === item.key);
    const unit = side?.price ?? 0;
    p = {
      lines: side ? [{ kind: "side", key: side.key, name: side.name, qty: 1, unit, total: unit }] : [],
      subtotal: unit,
    };
  }
  const qty = Math.max(1, Math.floor(item.qty));
  return { ...p, unit: p.subtotal, total: p.subtotal * qty };
}

export interface CartTotals {
  items: { id: string; unit: number; total: number }[];
  subtotal: number;
  /** How much more to reach free delivery (0 when reached or not configured). */
  toFreeDelivery: number;
  freeDelivery: boolean;
  hasCombo: boolean;
}

export function priceCart(cat: Catalog, items: readonly CartItem[]): CartTotals {
  const priced = items.map((it) => ({ id: it.id, ...priceItem(cat, it) }));
  const subtotal = priced.reduce((a, p) => a + p.total, 0);
  const threshold = cat.data.restaurant.free_delivery_threshold;
  return {
    items: priced.map((p) => ({ id: p.id, unit: p.unit, total: p.total })),
    subtotal,
    toFreeDelivery: threshold > 0 ? Math.max(0, threshold - subtotal) : 0,
    freeDelivery: threshold > 0 && subtotal >= threshold,
    hasCombo: items.some((it) => it.type === "burger" && Boolean(it.combo)),
  };
}
