import { describe, expect, it } from "vitest";
import seed from "../../data/seed/demo-restaurant.json";
import { RestaurantData } from "@/engine/types";
import { changeCurrency, rescaleAmount } from "@/engine/currency";

describe("currency switch", () => {
  it("rescales minor units", () => {
    expect(rescaleAmount(3500, 3, 2)).toBe(350);
    expect(rescaleAmount(350, 2, 3)).toBe(3500);
    expect(rescaleAmount(3500, 3, 3)).toBe(3500);
  });
  it("keeps displayed numbers when switching JOD → SAR", () => {
    const data = RestaurantData.parse(seed);
    const out = changeCurrency(data, "SAR", 2);
    expect(out.restaurant.currency).toBe("SAR");
    expect(out.builders[0].base_price).toBe(350);
    expect(out.ingredients.find((i) => i.key === "cheese_cheddar")!.price).toBe(30);
    expect(out.drink_presets.iced_latte.price).toBe(200);
    // original untouched
    expect(data.builders[0].base_price).toBe(3500);
  });
});
