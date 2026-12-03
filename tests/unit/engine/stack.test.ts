import { describe, expect, it } from "vitest";
import {
  addIngredient,
  assetsOf,
  autoOrder,
  autoRank,
  burgerHeight,
  burgerItems,
  emptyBurger,
  fromLayers,
  ingredientCounts,
  moveLayer,
  proteinCount,
  removeIngredient,
  removeLayer,
  setDoneness,
  setProteinCount,
  stackHeightCm,
  stepIngredientKeys,
  validateBurger,
  selectIngredient,
  isSelected,
  stepFor,
} from "@/engine/stack";
import { getBuilder, ingredientAssets, layerCategory, stackBuilder, fillBuilder, vesselFor } from "@/engine/catalog";
import { CLASSIC, burgerBuilder as B, cat, data, ing, manifest } from "../helpers";

const build = (...keys: string[]) => keys.reduce((s, k) => addIngredient(cat, B, s, ing(k)), emptyBurger());

describe("auto stack order (customer mode)", () => {
  it("puts sauce on the bun, lettuce under the patty, other veg on top", () => {
    const s = build("patty_beef", "tomato", "sauce_garlic", "lettuce", "cheese_cheddar", "bun_sesame");
    expect(assetsOf(s)).toEqual([
      "bun_sesame_bottom",
      "sauce_garlic",
      "lettuce",
      "patty_beef",
      "cheese_cheddar",
      "tomato",
      "bun_sesame_top",
    ]);
  });

  it("ranks by the builder's auto_stack_order", () => {
    expect(autoRank(cat, B, "lettuce")).toBeLessThan(autoRank(cat, B, "patty_beef"));
    expect(autoRank(cat, B, "tomato")).toBeGreaterThan(autoRank(cat, B, "egg"));
    expect(autoRank(cat, B, "not_in_menu")).toBeLessThan(autoRank(cat, B, "bun_sesame_top"));
    const noOrder = { ...B, auto_stack_order: undefined };
    expect(autoRank(cat, noOrder, "sauce_garlic")).toBeLessThan(autoRank(cat, noOrder, "patty_beef"));
    const noTop = { ...B, auto_stack_order: ["sauce"] };
    expect(autoRank(cat, noTop, "patty_beef")).toBe(1);
  });

  it("autoOrder sorts a messy stack", () => {
    const messy = fromLayers(["bun_sesame_top", "patty_beef", "bun_sesame_bottom"]);
    expect(assetsOf(autoOrder(cat, B, messy))).toEqual(["bun_sesame_bottom", "patty_beef", "bun_sesame_top"]);
  });

  it("swapping the bun replaces both halves", () => {
    const s = addIngredient(cat, B, build("bun_sesame", "patty_beef"), ing("bun_brioche"));
    expect(assetsOf(s)).toEqual(["bun_brioche_bottom", "patty_beef", "bun_brioche_top"]);
  });

  it("removes by ingredient, by layer id, and moves layers", () => {
    let s = build("bun_sesame", "patty_beef", "tomato", "onion");
    s = removeIngredient(cat, s, "tomato");
    expect(assetsOf(s)).not.toContain("tomato");
    const onion = s.layers.find((l) => l.asset === "onion")!;
    s = removeLayer(s, onion.id);
    expect(assetsOf(s)).toEqual(["bun_sesame_bottom", "patty_beef", "bun_sesame_top"]);
    expect(assetsOf(moveLayer(s, 1, 0))[0]).toBe("patty_beef");
    expect(assetsOf(moveLayer(s, 0, 99))[2]).toBe("bun_sesame_bottom");
    expect(moveLayer(s, 9, 0)).toBe(s);
  });

  it("gives every layer a unique id", () => {
    const s = build("bun_sesame", "patty_beef", "pickles", "pickles");
    expect(new Set(s.layers.map((l) => l.id)).size).toBe(s.layers.length);
  });
});

describe("protein count and doneness", () => {
  it("doubles, triples and back", () => {
    const s = build("bun_sesame", "patty_beef", "cheese_cheddar");
    const triple = setProteinCount(cat, B, s, 3);
    expect(proteinCount(cat, triple)).toBe(3);
    expect(assetsOf(triple).slice(1, 4)).toEqual(["patty_beef", "patty_beef", "patty_beef"]);
    expect(proteinCount(cat, setProteinCount(cat, B, triple, 1))).toBe(1);
    expect(setProteinCount(cat, B, emptyBurger(), 2).layers).toHaveLength(0);
    expect(setProteinCount(cat, B, s, 0)).toBe(s);
  });
  it("stores doneness", () => {
    expect(setDoneness(emptyBurger(), "medium").doneness).toBe("medium");
  });
});

describe("validation", () => {
  it("needs a bun and a protein", () => {
    const issues = validateBurger(cat, B, build("cheese_cheddar"));
    expect(issues.map((i) => i.step).sort()).toEqual(["bun", "protein"]);
    expect(validateBurger(cat, B, fromLayers(CLASSIC))).toEqual([]);
  });
  it("enforces max per step", () => {
    const s = build("bun_sesame", "patty_beef", "cheese_cheddar", "cheese_swiss", "cheese_mozzarella", "cheese_halloumi");
    expect(validateBurger(cat, B, s)).toEqual([{ kind: "too_many", step: "cheese", max: 3, count: 4 }]);
    const quad = fromLayers(["bun_sesame_bottom", "patty_beef", "patty_beef", "patty_beef", "patty_beef", "bun_sesame_top"]);
    expect(validateBurger(cat, B, quad)[0]).toMatchObject({ step: "protein", max: 3 });
    const twoBuns = fromLayers(["bun_sesame_bottom", "bun_black_bottom", "patty_beef"]);
    expect(validateBurger(cat, B, twoBuns)[0]).toMatchObject({ step: "bun", count: 2 });
  });
});

describe("derived info", () => {
  const classic = fromLayers(CLASSIC);
  it("counts ingredients (a bun once)", () => {
    const c = ingredientCounts(cat, classic);
    expect(c.get("bun_sesame")).toBe(1);
    expect(c.get("patty_beef")).toBe(1);
    expect(stepIngredientKeys(cat, classic, ["veg"])).toEqual(["lettuce", "tomato", "onion", "pickles"]);
  });
  it("measures a realistic height (Classic ≈ 9 cm, board ignored)", () => {
    const { cm } = burgerHeight(cat, fromLayers(["board", ...CLASSIC]));
    expect(cm).toBeGreaterThan(8);
    expect(cm).toBeLessThan(10);
    expect(stackHeightCm(400)).toBe(11);
  });
  it("lists items for rules", () => {
    const items = burgerItems(cat, classic);
    expect(items[0]).toEqual({ key: "bun_sesame", asset: "bun_sesame_bottom", category: "bun" });
    expect(items.find((i) => i.asset === "bun_sesame_top")).toBeUndefined();
    expect(burgerItems(cat, fromLayers(["board"]))[0].category).toBe("stage");
  });
});

describe("catalog", () => {
  it("resolves builders, vessels and categories", () => {
    expect(getBuilder(data, "drink")?.kind).toBe("fill");
    expect(stackBuilder(data)?.key).toBe("burger");
    expect(fillBuilder(data)?.key).toBe("drink");
    const v = vesselFor(manifest, "glass_tall")!;
    expect(v).toMatchObject({ back: "glass_back", front: "glass_front", capacity: 400, opaque: false });
    expect(vesselFor(manifest, "mug")?.opaque).toBe(true);
    expect(vesselFor(manifest, "nope")?.capacity).toBeGreaterThan(0);
    expect(vesselFor({ ...manifest, drink: {} }, "x")).toBeNull();
    expect(layerCategory(cat, "board")).toBe("stage");
    expect(layerCategory(cat, "nothing")).toBe("extra");
    expect(ingredientAssets(ing("bun_black"))).toEqual({ bottom: "bun_black_bottom", top: "bun_black_top" });
    expect(ingredientAssets({ ...ing("tomato"), asset: undefined })).toEqual({ single: "tomato" });
  });
});

describe("customer selection rules (no unlimited layers)", () => {
  const tapAll = (keys: string[], start = emptyBurger()) =>
    keys.reduce((s, k) => selectIngredient(cat, B, s, ing(k)).state, start);

  it("tapping a protein many times never adds more patties", () => {
    const s = tapAll(Array(20).fill("patty_beef"));
    expect(proteinCount(cat, s)).toBe(1);
  });

  it("switching protein replaces it and keeps single/double/triple", () => {
    let s = tapAll(["bun_sesame", "patty_beef"]);
    s = setProteinCount(cat, B, s, 2);
    const r = selectIngredient(cat, B, s, ing("patty_chicken_crispy"));
    expect(r).toMatchObject({ ok: true, change: "replaced" });
    expect(assetsOf(r.state).filter((a) => a.startsWith("patty"))).toEqual(["patty_chicken_crispy", "patty_chicken_crispy"]);
  });

  it("a required single choice cannot be tapped away; buns replace each other", () => {
    let s = tapAll(["bun_sesame", "patty_beef"]);
    expect(selectIngredient(cat, B, s, ing("patty_beef"))).toMatchObject({ ok: true, change: "kept" });
    s = selectIngredient(cat, B, s, ing("bun_black")).state;
    expect(assetsOf(s)).toEqual(["bun_black_bottom", "patty_beef", "bun_black_top"]);
  });

  it("multi-choice steps toggle and stop at their max", () => {
    let s = tapAll(["bun_sesame", "patty_beef", "cheese_cheddar", "cheese_swiss", "cheese_mozzarella"]);
    const r = selectIngredient(cat, B, s, ing("cheese_halloumi"));
    expect(r).toMatchObject({ ok: false, reason: "max", max: 3, step: "cheese" });
    expect(r.state).toBe(s);
    s = selectIngredient(cat, B, s, ing("cheese_swiss")).state; // toggle off
    expect(stepIngredientKeys(cat, s, ["cheese"])).toEqual(["cheese_cheddar", "cheese_mozzarella"]);
    expect(selectIngredient(cat, B, s, ing("cheese_halloumi")).ok).toBe(true);
  });

  it("each veg/sauce/extra is added at most once", () => {
    const s = tapAll(["bun_sesame", "patty_beef", "tomato", "tomato", "tomato"]);
    expect(assetsOf(s).filter((a) => a === "tomato")).toHaveLength(1); // added, removed, added
    const veg = tapAll(["lettuce", "tomato", "onion", "pickles", "jalapeno", "mushroom", "lettuce"], s);
    expect(validateBurger(cat, B, veg)).toEqual([]);
  });

  it("protein count is clamped to the builder's range (1–3)", () => {
    const s = tapAll(["bun_sesame", "patty_beef"]);
    expect(proteinCount(cat, setProteinCount(cat, B, s, 99))).toBe(3);
  });

  it("an ingredient with no step is simply added", () => {
    const orphan = { ...ing("egg"), key: "mystery", category: "nothing" };
    expect(selectIngredient(cat, B, emptyBurger(), orphan)).toMatchObject({ ok: true, change: "added" });
    expect(isSelected(cat, emptyBurger(), ing("egg"))).toBe(false);
    expect(stepFor(B, ing("tomato"))?.key).toBe("veg");
  });

  it("an optional single choice can be removed", () => {
    const optional = { ...B, steps: B.steps.map((st) => (st.key === "cheese" ? { ...st, max: 1 } : st)) };
    let s = selectIngredient(cat, optional, emptyBurger(), ing("cheese_cheddar")).state;
    s = selectIngredient(cat, optional, s, ing("cheese_cheddar")).state;
    expect(s.layers).toHaveLength(0);
  });

  it("starts a new burger empty with the seed, or from step defaults when a restaurant sets them", async () => {
    const { defaultBurger, validateBurger, assetsOf } = await import("@/engine/stack");
    expect(assetsOf(defaultBurger(cat, B))).toEqual([]);
    const withDefaults = {
      ...B,
      steps: B.steps.map((st) =>
        st.key === "bun" ? { ...st, default: ["bun_sesame"] } : st.key === "protein" ? { ...st, default: ["patty_beef"] } : st.key === "veg" ? { ...st, default: ["lettuce", "tomato"] } : st,
      ),
    };
    const b = defaultBurger(cat, withDefaults);
    expect(assetsOf(b)).toEqual(["bun_sesame_bottom", "lettuce", "patty_beef", "tomato", "bun_sesame_top"]);
    expect(validateBurger(cat, withDefaults, b)).toEqual([]);
    const odd = { ...B, steps: [{ key: "x", title: { ar: "", en: "" }, categories: ["veg"], default: ["nope", "tomato"] }] };
    expect(assetsOf(defaultBurger(cat, odd))).toEqual(["tomato"]);
  });
});

