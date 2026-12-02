import { describe, expect, it } from "vitest";
import { evaluateUpsells, fillMessage, offerValues } from "@/engine/upsell";
import { funTitle, funTitles } from "@/engine/titles";
import { surpriseBurger } from "@/engine/surprise";
import { assetsOf, fromLayers, setProteinCount, validateBurger, emptyBurger } from "@/engine/stack";
import { buildCatalog } from "@/engine/catalog";
import { money } from "@/engine/i18n";
import { burgerBuilder as B, CLASSIC, cat, data, preset } from "../helpers";

describe("upsells", () => {
  it("offers the double after the protein step, priced from the data", () => {
    const offers = evaluateUpsells(cat, { type: "step_completed", step: "protein" }, { vars: { count: 1, protein_key: "patty_beef" } });
    expect(offers.map((o) => o.rule.key)).toEqual(["go_double"]);
    expect(offers[0].values.price).toBe(1500);
    const msg = fillMessage(offers[0].rule.message.ar, offers[0].values, (m) => money(m, "JOD", 3, "ar"));
    expect(msg).toBe("خليها دبل بـ ١٫٥٠٠ د.أ بس؟");
    expect(evaluateUpsells(cat, { type: "step_completed", step: "protein" }, { vars: { count: 2 } })).toEqual([]);
    expect(evaluateUpsells(cat, { type: "step_completed", step: "cheese" }, { vars: { count: 1 } })).toEqual([]);
  });

  it("nudges toward free delivery only when close", () => {
    const fire = (subtotal: number) => evaluateUpsells(cat, { type: "cart_changed" }, { vars: { subtotal } }).map((o) => o.rule.key);
    expect(fire(7000)).toEqual(["free_delivery"]);
    expect(fire(5000)).toEqual([]);
    expect(fire(8000)).toEqual([]);
    expect(evaluateUpsells(cat, { type: "cart_changed" }, { vars: { subtotal: 7000 } })[0].values.price).toBe(1000);
  });

  it("asks to make it a meal before checkout, with the savings", () => {
    const offers = evaluateUpsells(cat, { type: "before_checkout" }, { vars: { has_combo: false } });
    expect(offers[0].rule.key).toBe("make_meal");
    expect(offers[0].values.saves).toBe(750);
    expect(evaluateUpsells(cat, { type: "before_checkout" }, { vars: { has_combo: true } })).toEqual([]);
  });

  it("respects dismissed and disabled rules", () => {
    const ctx = { vars: { has_combo: false }, dismissed: new Set(["make_meal"]) };
    expect(evaluateUpsells(cat, { type: "before_checkout" }, ctx)).toEqual([]);
    const off = buildCatalog({ ...data, upsell_rules: data.upsell_rules.map((r) => ({ ...r, enabled: false })) }, cat.manifest);
    expect(evaluateUpsells(off, { type: "before_checkout" }, { vars: { has_combo: false } })).toEqual([]);
  });

  it("fills unknown placeholders with nothing and handles odd offers", () => {
    expect(fillMessage("save {saves}!", {}, String)).toBe("save !");
    const rule = { ...data.upsell_rules[0], offer: { action: "set_count", value: 3 } };
    expect(offerValues(cat, rule, { count: "x" }).price).toBe(2 * 1500);
    expect(offerValues(cat, { ...rule, offer: { action: "other", value: 1 } }, {})).toEqual({});
  });
});

describe("fun titles", () => {
  const titleOf = (layers: string[]) => funTitle(cat, fromLayers(layers))?.key ?? null;
  it("names a few signature builds", () => {
    expect(titleOf(CLASSIC)).toBeNull();
    expect(titleOf(["bun_sesame_bottom", "patty_beef", "cheese_cheddar", "cheese_swiss", "cheese_halloumi", "bun_sesame_top"])).toBe("cheese_monster");
    expect(funTitle(cat, setProteinCount(cat, B, fromLayers(CLASSIC), 3))?.key).toBe("starving");
    expect(titleOf(["lettuce", "tomato", "onion", "pickles", "mushroom"])).toBe("green");
    expect(titleOf(["jalapeno", "sauce_spicy"])).toBe("fire");
  });
  it("crowns tall burgers The Tower", () => {
    const tower = setProteinCount(cat, B, fromLayers(["bun_brioche_bottom", "patty_beef", "cheese_halloumi", "mushroom", "tomato", "lettuce", "onion", "egg", "onion_rings_fried", "beef_bacon", "avocado", "bun_brioche_top"]), 3);
    expect(funTitles(cat, fromLayers(preset("monster").layers)).map((t) => t.key)).not.toContain("tower");
    expect(funTitles(cat, tower).map((t) => t.key)).toContain("tower");
  });
});

describe("surprise me", () => {
  it("is reproducible and always a valid burger", () => {
    expect(assetsOf(surpriseBurger(cat, 42))).toEqual(assetsOf(surpriseBurger(cat, 42)));
    for (let seed = 1; seed <= 40; seed++) {
      const s = surpriseBurger(cat, seed);
      expect(validateBurger(cat, B, s), `seed ${seed}`).toEqual([]);
    }
    const seen = new Set(Array.from({ length: 10 }, (_, i) => assetsOf(surpriseBurger(cat, i + 100)).join()));
    expect(seen.size).toBeGreaterThan(5);
  });
  it("returns an empty burger when there is no stack builder", () => {
    const noBurger = buildCatalog({ ...data, builders: data.builders.filter((b) => b.kind !== "stack") }, cat.manifest);
    expect(surpriseBurger(noBurger, 1)).toEqual(emptyBurger());
  });
});
