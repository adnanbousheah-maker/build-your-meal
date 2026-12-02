import { describe, expect, it } from "vitest";
import {
  activeSteps,
  drinkContents,
  drinkItems,
  emptyDrink,
  ICE_CUBES,
  pickBase,
  pour,
  setExtraCount,
  setIce,
  stepItems,
  toggleExtra,
  totalMl,
} from "@/engine/fill";
import { cat, data, drinkBuilder as D } from "../helpers";

const step = (key: string) => D.steps.find((s) => s.key === key)!;
const latte = () => pickBase(emptyDrink(), "iced_latte", data.drink_presets.iced_latte);

describe("drink builder", () => {
  it("a base brings its ice level and clears extras", () => {
    const s = pickBase(toggleExtra(latte(), step("syrup"), "syrup_caramel"), "orange_juice", data.drink_presets.orange_juice);
    expect(s).toMatchObject({ base: "orange_juice", ice: "less", extras: {} });
    expect(pickBase(emptyDrink(), "x", undefined).ice).toBe("normal");
    expect(setIce(s, "none").ice).toBe("none");
  });

  it("extra shots only apply to the latte", () => {
    expect(activeSteps(D, latte()).map((s) => s.key)).toContain("shots");
    const oj = pickBase(emptyDrink(), "orange_juice", data.drink_presets.orange_juice);
    expect(activeSteps(D, oj).map((s) => s.key)).not.toContain("shots");
    expect(activeSteps(D, emptyDrink()).map((s) => s.key)).not.toContain("shots");
  });

  it("toggles distinct extras up to max, repeats single-item extras", () => {
    let s = latte();
    s = toggleExtra(s, step("syrup"), "syrup_caramel");
    s = toggleExtra(s, step("syrup"), "syrup_vanilla");
    s = toggleExtra(s, step("syrup"), "chocolate_sauce"); // max 2: ignored
    expect(s.extras.syrup).toEqual(["syrup_caramel", "syrup_vanilla"]);
    s = toggleExtra(s, step("syrup"), "syrup_caramel");
    expect(s.extras.syrup).toEqual(["syrup_vanilla"]);
    s = toggleExtra(s, step("shots"), "espresso");
    s = toggleExtra(s, step("shots"), "espresso");
    expect(s.extras.shots).toEqual(["espresso", "espresso"]);
    expect(toggleExtra(s, step("shots"), "espresso").extras.shots).toEqual([]); // cycles back
    expect(setExtraCount(s, step("shots"), "espresso", 9).extras.shots).toHaveLength(2);
    expect(setExtraCount(s, step("shots"), "espresso", -1).extras.shots).toHaveLength(0);
    expect(stepItems(step("topping"))).toContain("whipped_cream");
    const unlimited = { ...step("topping"), max: undefined };
    let t = latte();
    for (const k of ["whipped_cream", "cinnamon", "mint_leaves"]) t = toggleExtra(t, unlimited, k);
    expect(t.extras.topping).toHaveLength(3);
    expect(setExtraCount(t, { ...step("shots"), max: undefined }, "espresso", 4).extras.shots).toHaveLength(4);
    expect(setIce(emptyDrink(), "unknown_level").ice).toBe("unknown_level");
    expect(drinkContents(cat, D, setIce(emptyDrink(), "unknown_level")).iceCubes).toBe(0);
    expect(stepItems({ key: "x", title: { ar: "", en: "" } })).toEqual([]);
  });

  it("layers syrups at the bottom and shots on top", () => {
    let s = latte();
    s = toggleExtra(s, step("syrup"), "syrup_caramel");
    s = toggleExtra(s, step("shots"), "espresso");
    s = toggleExtra(s, step("topping"), "whipped_cream");
    const c = drinkContents(cat, D, s);
    expect(c.fills).toEqual([
      { liquid: "syrup_caramel", ml: 15 },
      { liquid: "milk", ml: 220 },
      { liquid: "espresso", ml: 90 }, // preset 60 + extra shot 30, merged
    ]);
    expect(c.ml).toBe(325);
    expect(c.capacity).toBe(400);
    expect(c.level).toBeCloseTo(325 / 400);
    expect(c.iceCubes).toBe(ICE_CUBES.normal);
    expect(c.toppings).toEqual(["whipped_cream"]);
    expect(drinkItems(cat, D, s).map((i) => i.key)).toEqual(["syrup_caramel", "milk", "espresso", "whipped_cream"]);
  });

  it("keeps preset toppings and never overflows", () => {
    const lim = pickBase(emptyDrink(), "limonana", data.drink_presets.limonana);
    expect(drinkContents(cat, D, lim).toppings).toEqual(["mint_leaves"]);
    expect(pour([{ liquid: "milk", ml: 390 }], "espresso", 60, 400)).toEqual([
      { liquid: "milk", ml: 390 },
      { liquid: "espresso", ml: 10 },
    ]);
    expect(totalMl(pour([], "milk", 999, 400))).toBe(400);
    expect(drinkContents(cat, D, emptyDrink()).ml).toBe(0);
    expect(drinkContents(cat, { ...D, vessel: "none" }, emptyDrink()).capacity).toBe(400);
  });
});
