import { describe, expect, it } from "vitest";
import { presetPrice, priceBurger, priceCart, priceDrink, priceItem, type CartItem } from "@/engine/pricing";
import { emptyDrink, pickBase, toggleExtra } from "@/engine/fill";
import { fromLayers, setProteinCount } from "@/engine/stack";
import { burgerBuilder as B, CLASSIC, cat, data, drinkBuilder as D, preset } from "../helpers";

const step = (key: string) => D.steps.find((s) => s.key === key)!;

describe("burger pricing (golden)", () => {
  it("Classic preset = 3.500 + 0.300 = 3.800 JOD", () => {
    const p = priceBurger(cat, fromLayers(CLASSIC));
    expect(p.subtotal).toBe(3800);
    expect(p.lines.map((l) => [l.kind, l.key, l.total])).toEqual([
      ["base", "burger", 3500],
      ["ingredient", "cheese_cheddar", 300],
    ]);
  });

  it("triple beef adds 2 × 1.500", () => {
    const single = fromLayers(CLASSIC);
    const triple = setProteinCount(cat, B, single, 3);
    expect(priceBurger(cat, triple).subtotal - priceBurger(cat, single).subtotal).toBe(2 * 1500);
    expect(priceBurger(cat, triple).lines.find((l) => l.kind === "extra_protein")).toMatchObject({ qty: 2, unit: 1500 });
  });

  it("prices buns once, extras per layer", () => {
    expect(presetPrice(cat, preset("monster").layers)).toBe(3500 + 250 + 150 + 300 + 1500 + 350 + 700 + 500 + 400);
    expect(presetPrice(cat, ["cheese_cheddar", "cheese_cheddar"])).toBe(3500 + 600);
    expect(presetPrice(cat, ["unknown_layer"])).toBe(3500);
    expect(priceBurger(cat, { ...fromLayers([]), builder: "nope" }).subtotal).toBe(0);
  });
});

describe("drink pricing", () => {
  it("preset price + extras", () => {
    let s = pickBase(emptyDrink(), "iced_latte", data.drink_presets.iced_latte);
    s = toggleExtra(s, step("syrup"), "syrup_caramel");
    s = toggleExtra(s, step("shots"), "espresso");
    s = toggleExtra(s, step("shots"), "espresso");
    s = toggleExtra(s, step("topping"), "whipped_cream");
    const p = priceDrink(cat, s);
    expect(p.subtotal).toBe(2000 + 250 + 2 * 400 + 200);
    expect(p.lines.find((l) => l.key === "shots:espresso")).toMatchObject({ qty: 2, unit: 400 });
    expect(priceDrink(cat, s, { baseIncluded: true }).subtotal).toBe(250 + 800 + 200);
  });
  it("base price without a preset; unknown builder is free", () => {
    expect(priceDrink(cat, emptyDrink()).subtotal).toBe(D.base_price);
    expect(priceDrink(cat, { ...emptyDrink(), builder: "x" }).subtotal).toBe(0);
  });
});

describe("cart", () => {
  const burger = (extra: Partial<Extract<CartItem, { type: "burger" }>> = {}): CartItem => ({
    id: "b1",
    type: "burger",
    state: fromLayers(CLASSIC),
    qty: 1,
    ...extra,
  });

  it("adds a meal combo, and a built drink's extras for the signature meal", () => {
    expect(priceItem(cat, burger({ combo: "meal_classic" })).total).toBe(3800 + 1500);
    const drink = toggleExtra(pickBase(emptyDrink(), "iced_latte", data.drink_presets.iced_latte), step("syrup"), "syrup_vanilla");
    expect(priceItem(cat, burger({ combo: "meal_signature", comboDrink: drink })).total).toBe(3800 + 2500 + 250);
    expect(priceItem(cat, burger({ combo: "no_such_combo" })).total).toBe(3800);
  });

  it("multiplies by quantity and totals the cart", () => {
    const items: CartItem[] = [
      burger({ qty: 2 }),
      { id: "d1", type: "drink", state: pickBase(emptyDrink(), "limonana", data.drink_presets.limonana), qty: 1 },
      { id: "s1", type: "side", key: "fries", qty: 1 },
      { id: "s2", type: "side", key: "nope", qty: 1 },
    ];
    const t = priceCart(cat, items);
    expect(t.subtotal).toBe(2 * 3800 + 1750 + 1000);
    expect(t.items[0]).toEqual({ id: "b1", unit: 3800, total: 7600 });
    expect(t.freeDelivery).toBe(true);
    expect(t.toFreeDelivery).toBe(0);
    expect(t.hasCombo).toBe(false);
    expect(priceItem(cat, { id: "z", type: "side", key: "fries", qty: 0 }).total).toBe(1000);
  });

  it("knows how far free delivery is", () => {
    const t = priceCart(cat, [burger({ combo: "meal_classic" })]);
    expect(t.toFreeDelivery).toBe(8000 - 5300);
    expect(t.hasCombo).toBe(true);
    const noThreshold = { ...cat, data: { ...data, restaurant: { ...data.restaurant, free_delivery_threshold: 0 } } };
    expect(priceCart(noThreshold, [burger()])).toMatchObject({ toFreeDelivery: 0, freeDelivery: false });
  });
});
