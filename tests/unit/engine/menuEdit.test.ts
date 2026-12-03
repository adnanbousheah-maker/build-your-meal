import { describe, expect, it } from "vitest";
import {
  bunCategories,
  clampGeometry,
  deleteCombo,
  deleteIngredient,
  deleteSide,
  groupIngredients,
  ingredientAssetKeys,
  ingredientUsage,
  isSingleChoice,
  isUsed,
  moveStep,
  newIngredient,
  normalizeRule,
  photoGeometry,
  setCountMax,
  setStepDefaults,
  setStepRule,
  slugKey,
  stepForCategory,
  updateBuilder,
  updateStep,
  upsertCombo,
  upsertIngredient,
  upsertSide,
} from "@/engine/menuEdit";
import { RestaurantData } from "@/engine/types";
import { seedData } from "../helpers";

const data = seedData;
const B = "burger";
const step = (d: RestaurantData, key: string) => d.builders[0]!.steps.find((s) => s.key === key)!;

describe("menu editing helpers", () => {
  it("makes unique, readable keys from English names", () => {
    let i = 0;
    const seq = [0.1, 0.1, 0.5];
    const r = () => seq[i++ % seq.length]!;
    const a = slugKey("Smoked Gouda!", [], r);
    expect(a).toMatch(/^smoked_gouda_[0-9a-z]{4}$/);
    const b = slugKey("Smoked Gouda!", [a], r);
    expect(b).not.toBe(a);
    expect(slugKey("جبنة", [], () => 0)).toBe("item_0000");
    // Every random suffix taken → numbered fallback.
    expect(slugKey("x", ["x_0000"], () => 0)).toBe("x_2");
  });

  it("creates ingredients with their own asset keys (buns have two)", () => {
    const bun = newIngredient({ key: "potato", category: "bun", name: { ar: "بطاطا", en: "Potato" }, price: 250.4, bun: true });
    expect(bun).toMatchObject({ asset_bottom: "custom_potato_bottom", asset_top: "custom_potato_top", price: 250 });
    expect(ingredientAssetKeys(bun)).toEqual(["custom_potato_bottom", "custom_potato_top"]);
    const one = newIngredient({ key: "gouda", category: "cheese", name: { ar: "غودا", en: "Gouda" }, price: -5, bun: false });
    expect(one).toMatchObject({ asset: "custom_gouda", price: 0 });
    expect(ingredientAssetKeys({ ...one, asset: undefined })).toEqual(["gouda"]);
    const added = upsertIngredient(data, one);
    expect(RestaurantData.safeParse(added).success).toBe(true);
    expect(added.ingredients.at(-1)?.key).toBe("gouda");
    const renamed = upsertIngredient(added, { ...one, name: { ar: "غودا مدخنة", en: "Smoked gouda" } });
    expect(renamed.ingredients.length).toBe(added.ingredients.length);
    expect(deleteIngredient(renamed, "gouda").ingredients.some((i) => i.key === "gouda")).toBe(false);
    expect(bunCategories(data)).toEqual(["bun"]);
  });

  it("reports where an ingredient is used", () => {
    // The seed starts burgers empty; a restaurant may set step defaults.
    const withDefault = setStepDefaults(data, B, "protein", ["patty_beef"]);
    const u = ingredientUsage(withDefault, "patty_beef");
    expect(u.presets.length).toBeGreaterThan(0);
    expect(u.recipes.length).toBeGreaterThan(0);
    expect(u.steps.map((s) => s.en)).toContain("Pick your protein");
    expect(isUsed(u)).toBe(true);
    const free = ingredientUsage(data, "avocado_nope");
    expect(isUsed(free)).toBe(false);
  });

  it("groups ingredients by builder step, orphans last", () => {
    const g = groupIngredients(data);
    expect(g[0]?.step?.key).toBe("bun");
    expect(g.find((x) => x.step?.key === "cheese")?.items.map((i) => i.key)).toContain("cheese_cheddar");
    const orphan = upsertIngredient(data, newIngredient({ key: "x", category: "mystery", name: { ar: "x", en: "x" }, price: 0, bun: false }));
    expect(groupIngredients(orphan).at(-1)).toMatchObject({ step: null });
    expect(stepForCategory(data.builders[0], "veg")?.key).toBe("veg");
    expect(stepForCategory(undefined, "veg")).toBeUndefined();
  });

  it("keeps step rules valid", () => {
    expect(isSingleChoice(data, step(data, "bun"))).toBe(true);
    expect(isSingleChoice(data, step(data, "protein"))).toBe(true);
    expect(isSingleChoice(data, step(data, "cheese"))).toBe(false);
    expect(normalizeRule(true, 0, 5)).toEqual({ min: 1, max: 1 });
    expect(normalizeRule(false, 5, 2)).toEqual({ min: 2, max: 2 });
    expect(normalizeRule(false, -1, 0)).toEqual({ min: 0, max: 1 });
    expect(normalizeRule(false, 0, 99)).toEqual({ min: 0, max: 12 });
    const veg = setStepRule(setStepDefaults(data, B, "veg", ["lettuce", "tomato"]), B, "veg", 0, 1);
    expect(step(veg, "veg")).toMatchObject({ min: 0, max: 1, default: ["lettuce"] });
    expect(step(setStepRule(data, B, "bun", 0, 4), "bun")).toMatchObject({ min: 1, max: 1 });
    expect(step(setStepRule(data, B, "cheese", 1, 2), "cheese")).toMatchObject({ min: 1, max: 2 });
    expect(step(setStepRule(data, "nope", "cheese", 1, 2), "cheese")).toEqual(step(data, "cheese"));
  });

  it("sets protein portions within the labels", () => {
    expect(step(setCountMax(data, B, "protein", 2), "protein").count).toMatchObject({ min: 1, max: 2 });
    expect(step(setCountMax(data, B, "protein", 9), "protein").count?.max).toBe(3);
    expect(step(setCountMax(data, B, "protein", 0), "protein").count?.max).toBe(1);
    expect(step(setCountMax(data, B, "cheese", 2), "cheese")).toEqual(step(data, "cheese"));
  });

  it("sets defaults: own visible ingredients only, capped", () => {
    expect(step(setStepDefaults(data, B, "veg", ["lettuce", "patty_beef", "nope", "tomato", "lettuce"]), "veg").default).toEqual([
      "lettuce",
      "tomato",
    ]);
    // single choice keeps the last pick
    expect(step(setStepDefaults(data, B, "bun", ["bun_sesame", "bun_brioche"]), "bun").default).toEqual(["bun_brioche"]);
    const hidden = { ...data, ingredients: data.ingredients.map((i) => (i.key === "onion" ? { ...i, hidden: true } : i)) };
    expect(step(setStepDefaults(hidden, B, "veg", ["onion"]), "veg").default).toEqual([]);
  });

  it("reorders steps and edits titles and the builder", () => {
    const moved = moveStep(data, B, 0, 1);
    expect(moved.builders[0]!.steps.map((s) => s.key).slice(0, 2)).toEqual(["protein", "bun"]);
    expect(moveStep(data, B, 0, -1)).toEqual(data);
    expect(moveStep(data, "nope", 0, 1)).toEqual(data);
    const titled = updateStep(data, B, "veg", { title: { ar: "خضرة", en: "Greens" } });
    expect(step(titled, "veg").title.en).toBe("Greens");
    const priced = updateBuilder(data, B, { base_price: 4000 });
    expect(priced.builders[0]!.base_price).toBe(4000);
    expect(updateBuilder(data, "nope", { base_price: 1 }).builders[0]!.base_price).toBe(data.builders[0]!.base_price);
  });

  it("adds, edits and removes combos and sides", () => {
    const c = { key: "big_meal", name: { ar: "وجبة كبيرة", en: "Big meal" }, price: 2500, saves: 750 };
    const withCombo = upsertCombo(data, c);
    expect(withCombo.combos.at(-1)).toEqual(c);
    expect(upsertCombo(withCombo, { ...c, price: 2000 }).combos.find((x) => x.key === "big_meal")?.price).toBe(2000);
    expect(deleteCombo(withCombo, "big_meal").combos).toEqual(data.combos);
    const s = { key: "salad", name: { ar: "سلطة", en: "Salad" }, price: 900 };
    const withSide = upsertSide(data, s);
    expect(withSide.sides.at(-1)).toEqual(s);
    expect(upsertSide(withSide, { ...s, price: 1000 }).sides.find((x) => x.key === "salad")?.price).toBe(1000);
    expect(deleteSide(withSide, "salad").sides).toEqual(data.sides);
  });

  it("derives photo geometry from the alpha profile", () => {
    // 10 rows: 2 empty, 5 solid body, 3 thin drips
    const cov = [0, 0, 0.9, 1, 1, 1, 0.95, 0.2, 0.1, 0.05];
    expect(photoGeometry(cov, true)).toEqual({ base: 7, stack: 4 });
    expect(photoGeometry(cov, false)).toEqual({ base: 9, stack: 7 });
    expect(photoGeometry([0, 0, 0], true)).toEqual({ base: 3, stack: 2 });
    expect(photoGeometry([], true)).toEqual({ base: 0, stack: 0 });
    expect(clampGeometry(60, 80, 90)).toEqual({ base: 60, stack_height: 60 });
    expect(clampGeometry(60, 0, 0)).toEqual({ base: 2, stack_height: 1 });
  });
});
