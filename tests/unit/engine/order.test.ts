import { describe, expect, it } from "vitest";
import {
  advanceOrder,
  buildOrder,
  etaMinutes,
  ingredientLines,
  kitchenTicket,
  matchPreset,
  nextStatus,
  Order,
  repriceOrder,
  burgerFacts,
} from "@/engine/order";
import { fromLayers, setDoneness, setProteinCount } from "@/engine/stack";
import type { CartItem } from "@/engine/pricing";
import { burgerBuilder, cat, CLASSIC } from "../helpers";

const classic = fromLayers(CLASSIC);
const base = { id: "o1", number: 27, now: 1_000, mode: "pickup" as const, customer: "  Abu   Sanad " };

describe("orders", () => {
  it("builds a re-priced order from a cart and validates it with the schema", () => {
    const items: CartItem[] = [
      { id: "a", type: "burger", state: classic, qty: 2, combo: "meal_classic", name: "My  burger" },
      { id: "b", type: "side", key: "fries", qty: 1 },
    ];
    const r = buildOrder(cat, { ...base, items });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.order.customer).toBe("Abu Sanad");
    expect(r.order.status).toBe("new");
    expect(r.order.status_at.new).toBe(1_000);
    // classic 3.800 + meal 1.500 = 5.300 ×2 + fries 1.000
    expect(r.order.total).toBe(2 * (3800 + 1500) + 1000);
    expect(Order.parse(r.order)).toEqual(r.order);
    const [burger] = r.order.items;
    expect(burger?.type === "burger" && burger.name).toBe("My burger");
  });

  it("rejects empty carts, invalid burgers and unknown items; caps quantities", () => {
    expect(buildOrder(cat, { ...base, items: [] })).toEqual({ ok: false, error: "empty" });
    const noBun = fromLayers(["patty_beef"]);
    expect(buildOrder(cat, { ...base, items: [{ id: "x", type: "burger", state: noBun, qty: 1 }] })).toMatchObject({
      ok: false,
      error: "invalid_burger",
      itemId: "x",
    });
    expect(buildOrder(cat, { ...base, items: [{ id: "s", type: "side", key: "nope", qty: 1 }] })).toMatchObject({
      ok: false,
      error: "unknown_item",
    });
    const r = buildOrder(cat, { ...base, items: [{ id: "b", type: "burger", state: classic, qty: 99, combo: "bogus" }] });
    expect(r.ok && r.order.items[0]).toMatchObject({ qty: 20, combo: null });
    const drink = buildOrder(cat, {
      ...base,
      items: [{ id: "d", type: "drink", state: { kind: "fill", builder: "drink", vessel: "glass", fills: [], toppings: [] }, qty: 1 } as unknown as CartItem],
    });
    expect(drink).toMatchObject({ ok: false, error: "unknown_item" });
  });

  it("re-prices a received order and never trusts its total", () => {
    const r = buildOrder(cat, { ...base, items: [{ id: "a", type: "burger", state: classic, qty: 1 }] });
    if (!r.ok) throw new Error("expected ok");
    const tampered = { ...r.order, total: 1, subtotal: 1 };
    expect(repriceOrder(cat, tampered).total).toBe(3800);
  });

  it("moves through the kitchen flow and stops at done", () => {
    expect(nextStatus("new")).toBe("preparing");
    expect(nextStatus("ready")).toBe("done");
    expect(nextStatus("done")).toBeNull();
    expect(nextStatus("cancelled")).toBeNull();
    const r = buildOrder(cat, { ...base, items: [{ id: "a", type: "burger", state: classic, qty: 1 }] });
    if (!r.ok) throw new Error("expected ok");
    const p = advanceOrder(r.order, 2_000);
    expect(p.status).toBe("preparing");
    expect(p.status_at).toEqual({ new: 1_000, preparing: 2_000 });
    const done = advanceOrder(advanceOrder(p, 3_000), 4_000);
    expect(done.status).toBe("done");
    expect(advanceOrder(done, 5_000)).toBe(done);
  });

  it("estimates a ready time", () => {
    expect(etaMinutes({ items: [{ id: "a", type: "burger", state: classic, qty: 1 }] })).toBe(9);
    expect(etaMinutes({ items: [{ id: "a", type: "side", key: "fries", qty: 3 }] })).toBe(8);
    expect(etaMinutes({ items: [{ id: "a", type: "burger", state: classic, qty: 20 }] })).toBe(30);
  });

  it("names presets and lists ingredients grouped in stack order", () => {
    expect(matchPreset(cat, classic)?.key).toBe("classic");
    expect(matchPreset(cat, fromLayers(CLASSIC.slice(1)))).toBeUndefined();
    const double = setProteinCount(cat, burgerBuilder, classic, 2);
    const lines = ingredientLines(cat, double);
    expect(lines[0]).toMatchObject({ key: "bun_sesame", qty: 1 });
    expect(lines.find((l) => l.key === "patty_beef")?.qty).toBe(2);
    expect(lines.some((l) => l.key === "bun_sesame" && l.qty > 1)).toBe(false);
    expect(burgerFacts(cat, classic)).toMatchObject({ layers: CLASSIC.length });
  });

  it("makes a kitchen ticket: layers top to bottom, doneness, combo, sides", () => {
    const state = setDoneness(setProteinCount(cat, burgerBuilder, classic, 2), "well");
    const r = buildOrder(cat, {
      ...base,
      items: [
        { id: "a", type: "burger", state, qty: 1, combo: "meal_classic", name: "Tower" },
        { id: "b", type: "side", key: "fries", qty: 2 },
      ],
    });
    if (!r.ok) throw new Error("expected ok");
    const [b, s] = kitchenTicket(cat, r.order);
    expect(b).toMatchObject({ kind: "burger", customName: "Tower", protein: 2, doneness: { en: "Well done" } });
    expect(b?.title.en).toBe("Build your burger");
    expect(b?.custom).toBe(true);
    expect(b?.combo?.en).toMatch(/Meal/);
    expect(b?.layers.at(-1)?.key).toBe("bun_sesame");
    expect(s).toMatchObject({ kind: "side", qty: 2, title: { en: "Fries" } });
    const named = kitchenTicket(cat, { ...r.order, items: [{ id: "c", type: "burger", state: classic, qty: 1 }] });
    expect(named[0]?.title.en).toBe("The Classic");
    expect(named[0]?.custom).toBe(false);
    const unknownSide = kitchenTicket(cat, { ...r.order, items: [{ id: "d", type: "side", key: "gone", qty: 1 }] });
    expect(unknownSide[0]?.title).toEqual({ ar: "gone", en: "gone" });
  });
});
