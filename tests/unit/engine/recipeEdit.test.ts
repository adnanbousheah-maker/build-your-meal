import { describe, expect, it } from "vitest";
import {
  assignedCount,
  insertIndex,
  moveItem,
  pickableLayers,
  removeRecipe,
  slugify,
  TITLE_VARS,
  uniqueKey,
  unknownPlaceholders,
  unknownVariables,
  upsellPlaceholders,
  upsellVars,
} from "@/engine/recipeEdit";
import { manifest, seedData, CLASSIC } from "../helpers";

describe("admin editing helpers", () => {
  it("inserts bottom buns first, top buns last, the rest under the top bun", () => {
    expect(insertIndex(manifest, CLASSIC, "cheese_swiss")).toBe(CLASSIC.length - 1);
    expect(insertIndex(manifest, CLASSIC, "bun_brioche_bottom")).toBe(0);
    expect(insertIndex(manifest, CLASSIC, "bun_brioche_top")).toBe(CLASSIC.length);
    expect(insertIndex(manifest, ["bun_sesame_bottom", "patty_beef"], "cheese_swiss")).toBe(2);
    expect(insertIndex(manifest, [], "lettuce")).toBe(0);
  });

  it("moves items and ignores out-of-range moves", () => {
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveItem(["a", "b"], 0, 5)).toEqual(["a", "b"]);
    expect(moveItem(["a", "b"], 1, 1)).toEqual(["a", "b"]);
  });

  it("lists pickable layers from the menu, bottom bun first and top bun last", () => {
    const list = pickableLayers(manifest, seedData);
    expect(list[0]).toMatch(/_bottom$/);
    expect(list.at(-1)).toMatch(/_top$/);
    expect(list).toContain("patty_beef");
    expect(list).not.toContain("board");
    expect(new Set(list).size).toBe(list.length);
  });

  it("finds unknown variables, letting item fields through inside count()", () => {
    expect(unknownVariables("count(category=='cheese') >= 3", TITLE_VARS)).toEqual([]);
    expect(unknownVariables("protein_count >= 3 && cheeses > 1", TITLE_VARS)).toEqual(["cheeses"]);
    expect(unknownVariables("category == 'veg'", TITLE_VARS)).toEqual(["category"]);
    expect(unknownVariables("!has_combo", upsellVars("before_checkout"))).toEqual([]);
    expect(unknownVariables("-count > 1 || has('egg')", upsellVars("step_completed"))).toEqual([]);
    expect(unknownVariables("(((", TITLE_VARS)).toEqual([]);
    expect(upsellVars("nope")).toEqual(["free_delivery_threshold"]);
  });

  it("knows which placeholders an offer can fill", () => {
    expect(upsellPlaceholders({ offer: { action: "set_count", value: 2 } })).toEqual(["price"]);
    expect(upsellPlaceholders({ offer: { action: "suggest_item", value: "fries" } })).toEqual(["price"]);
    expect(upsellPlaceholders({ offer: { action: "open_step", value: "meal" } })).toEqual(["saves"]);
    expect(upsellPlaceholders({ offer: { action: "other", value: 1 } })).toEqual([]);
    expect(unknownPlaceholders("Only {price} {price} and {cost}", ["price"])).toEqual(["cost"]);
  });

  it("makes readable unique keys", () => {
    expect(slugify("  Abu Sanad's Burger! ")).toBe("abu-sanad-s-burger");
    expect(slugify("ليث")).toBe("");
    let i = 0;
    const seq = [0.5, 0.5, 0.1];
    const rand = () => seq[i++ % seq.length]!;
    const a = uniqueKey("Laith", [], rand, "staff");
    expect(a).toMatch(/^laith-[0-9a-z]{4}$/);
    const b = uniqueKey("ليث", [a], rand, "staff");
    expect(b).toMatch(/^staff-[0-9a-z]{4}$/);
    expect(uniqueKey("x", ["x-0000"], () => 0)).toBe("x-2");
  });

  it("removes a recipe and unassigns it from staff", () => {
    expect(assignedCount(seedData, "classic")).toBe(3);
    const next = removeRecipe(seedData, "classic");
    expect(next.training.recipes.some((r) => r.key === "classic")).toBe(false);
    expect(next.staff.every((s) => !s.assigned.includes("classic"))).toBe(true);
    expect(assignedCount(next, "classic")).toBe(0);
  });
});
