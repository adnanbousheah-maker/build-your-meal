/**
 * Switching currency keeps the numbers the owner sees (3.500 JOD → 3.50 SAR):
 * every money field is rescaled to the new number of minor units.
 */
import type { RestaurantData } from "./types";

export function rescaleAmount(minor: number, fromUnits: number, toUnits: number): number {
  if (fromUnits === toUnits) return minor;
  return Math.round(minor * 10 ** (toUnits - fromUnits));
}

export function changeCurrency(
  data: RestaurantData,
  code: string,
  toUnits: number,
): RestaurantData {
  const from = data.restaurant.currency_minor_units;
  const r = (v: number) => rescaleAmount(v, from, toUnits);
  return {
    ...data,
    restaurant: {
      ...data.restaurant,
      currency: code,
      currency_minor_units: toUnits,
      free_delivery_threshold: r(data.restaurant.free_delivery_threshold),
    },
    ingredients: data.ingredients.map((i) => ({
      ...i,
      price: r(i.price),
      ...(i.extra_price !== undefined ? { extra_price: r(i.extra_price) } : {}),
    })),
    builders: data.builders.map((b) => ({
      ...b,
      base_price: r(b.base_price),
      steps: b.steps.map((s) => (s.price_each !== undefined ? { ...s, price_each: r(s.price_each) } : s)),
    })),
    drink_presets: Object.fromEntries(
      Object.entries(data.drink_presets).map(([k, p]) => [k, { ...p, price: r(p.price) }]),
    ),
    combos: data.combos.map((c) => ({ ...c, price: r(c.price), saves: r(c.saves) })),
    sides: data.sides.map((s) => ({ ...s, price: r(s.price) })),
  };
}
