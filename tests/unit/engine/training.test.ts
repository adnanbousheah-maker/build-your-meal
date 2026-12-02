import { describe, expect, it } from "vitest";
import {
  checkLayer,
  expandLayers,
  nextLayer,
  normalizeActions,
  runs,
  scoreAttempt,
  scoreBurger,
  scoreDrink,
  starsFor,
  type DrinkAction,
} from "@/engine/training/score";
import { applies, applyModifiers, generateRush } from "@/engine/training/rush";
import { data, recipe } from "../helpers";

const S = data.training.scoring;
const classic = recipe("classic");
const perfect = expandLayers(classic);

describe("burger scoring", () => {
  it("a perfect Classic scores 100 with 3 stars", () => {
    const r = scoreBurger(classic, perfect, S);
    expect(r).toMatchObject({ score: 100, stars: 3, mistakes: [], correct: 10, max: 100 });
  });

  it("golden: sauce above the lettuce loses exactly the wrong_order points", () => {
    const swapped = [...perfect];
    [swapped[1], swapped[2]] = [swapped[2], swapped[1]]; // lettuce, then sauce
    const r = scoreBurger(classic, swapped, S);
    expect(r.points).toBe(100 + S.wrong_order);
    expect(r.score).toBe(95);
    expect(r.mistakes).toHaveLength(1);
    expect(r.mistakes[0]).toMatchObject({ kind: "wrong_order", item: "sauce_garlic" });
    expect(r.mistakes[0].tip?.ar).toContain("الصوص");
  });

  it("wrong quantity, missing and extra layers", () => {
    const twoPickles = perfect.filter((a, i) => !(a === "pickles" && i > perfect.indexOf("pickles") + 1));
    expect(scoreBurger(classic, twoPickles, S)).toMatchObject({ score: 95, mistakes: [{ kind: "wrong_qty", expected: 4, actual: 2 }] });
    const noOnion = perfect.filter((a) => a !== "onion");
    expect(scoreBurger(classic, noOnion, S)).toMatchObject({ score: 80, mistakes: [{ kind: "missing", item: "onion" }] });
    const withMushroom = [...perfect.slice(0, -1), "mushroom", perfect[perfect.length - 1]];
    expect(scoreBurger(classic, withMushroom, S)).toMatchObject({ score: 92, mistakes: [{ kind: "extra", item: "mushroom" }] });
  });

  it("hints cost points, time gives a bonus (capped at 100)", () => {
    expect(scoreBurger(classic, perfect, S, { hintsUsed: 2 }).score).toBe(94);
    const late = scoreBurger(classic, perfect.filter((a) => a !== "onion"), S, { timeBonus: true, secondsLeft: 12 });
    expect(late.timeBonus).toBe(12);
    expect(late.score).toBe(92);
    expect(scoreBurger(classic, perfect, S, { timeBonus: true, secondsLeft: 30 }).score).toBe(100);
    expect(scoreBurger(classic, perfect, S, { secondsLeft: 30 }).timeBonus).toBe(0);
  });

  it("an empty attempt scores 0", () => {
    expect(scoreBurger(classic, [], S)).toMatchObject({ score: 0, stars: 0 });
    expect(scoreBurger({ ...classic, layers: [] }, [], S).score).toBe(0);
  });

  it("stars", () => {
    expect([starsFor(100), starsFor(90), starsFor(60), starsFor(10)]).toEqual([3, 2, 1, 0]);
  });
});

describe("live guidance (learn / practice)", () => {
  it("knows the next layer and how many are left", () => {
    expect(runs(["a", "a", "b"])).toEqual([{ asset: "a", qty: 2 }, { asset: "b", qty: 1 }]);
    const pickleStart = perfect.indexOf("pickles");
    expect(nextLayer(classic, pickleStart + 1)).toMatchObject({ asset: "pickles", remaining: 3, qty: 4 });
    expect(nextLayer(classic, perfect.length)).toBeNull();
  });
  it("accepts the right layer and explains the wrong one", () => {
    expect(checkLayer(classic, perfect.slice(0, 1), "sauce_garlic").ok).toBe(true);
    const wrong = checkLayer(classic, perfect.slice(0, 1), "lettuce");
    expect(wrong.ok).toBe(false);
    expect(wrong.tip?.en).toMatch(/Sauce goes straight on the bun/);
    expect(checkLayer(classic, ["lettuce"], "sauce_garlic").ok).toBe(false);
    expect(checkLayer(classic, perfect, "tomato")).toMatchObject({ ok: false, expected: null });
  });
});

describe("drink scoring", () => {
  const latte = recipe("iced_caramel_latte");
  const good: DrinkAction[] = [
    { do: "fill", liquid: "syrup_caramel", ml: 12 },
    { do: "fill", liquid: "syrup_caramel", ml: 10 }, // two pumps, merged = 22 (within ±5)
    { do: "add", item: "ice", level: "less" },
    { do: "add", item: "ice", level: "normal" }, // last level wins
    { do: "fill", liquid: "milk", ml: 230 },
    { do: "fill", liquid: "espresso", ml: 60 },
    { do: "top", item: "caramel_drizzle" },
  ];

  it("passes within the ml tolerance", () => {
    expect(normalizeActions(good)).toHaveLength(5);
    expect(scoreDrink(latte, good, S)).toMatchObject({ score: 100, mistakes: [] });
    expect(scoreAttempt(latte, good, S).score).toBe(100);
  });

  it("flags ml outside the tolerance, wrong ice, order and missing toppings", () => {
    const heavy = good.map((a) => (a.do === "fill" && a.liquid === "milk" ? { ...a, ml: 300 } : a));
    expect(scoreDrink(latte, heavy, S).mistakes[0]).toMatchObject({ kind: "wrong_qty", item: "milk", expected: 220, actual: 300 });
    const lightIce = good.slice(0, 3).concat(good.slice(4));
    expect(scoreDrink(latte, lightIce, S).mistakes[0]).toMatchObject({ kind: "wrong_qty", item: "ice", expected: "normal", actual: "less" });
    const milkFirst: DrinkAction[] = [good[4], good[0], good[1], good[3], good[5], good[6]];
    expect(scoreDrink(latte, milkFirst, S).mistakes.map((m) => m.kind)).toContain("wrong_order");
    expect(scoreDrink(latte, good.slice(0, -1), S).mistakes).toMatchObject([{ kind: "missing", item: "caramel_drizzle" }]);
  });

  it("dispatches burgers and drinks", () => {
    expect(scoreAttempt(classic, perfect, S).score).toBe(100);
    const lim = recipe("limonana");
    const noTol = { ...lim, steps: lim.steps!.map((s) => ({ ...s, tolerance_ml: undefined })) };
    const pour = (ml: number): DrinkAction[] => [
      { do: "add", item: "ice", level: "normal" },
      { do: "fill", liquid: "lemon_mint", ml },
      { do: "top", item: "mint_leaves" },
      { do: "top", item: "lemon_slice" },
    ];
    expect(scoreDrink(noTol, pour(325), S).score).toBe(100); // default ±10%
    expect(scoreDrink(noTol, pour(340), S)).toMatchObject({ score: 88, max: 40 }); // 4 steps: −5 of 40
  });
});

describe("rush hour", () => {
  const keys = data.training.recipes.map((r) => r.key);
  it("is deterministic per seed and sized from the level", () => {
    const a = generateRush(data.training, keys, 7);
    const b = generateRush(data.training, keys, 7);
    expect(a.map((o) => [o.recipe.key, o.modifiers.map((m) => m.key)])).toEqual(b.map((o) => [o.recipe.key, o.modifiers.map((m) => m.key)]));
    expect(a).toHaveLength(5);
    expect(a[0].seconds).toBe(45);
    expect(generateRush(data.training, keys, 7, { orders: 2, startNumber: 30 }).map((o) => o.n)).toEqual([30, 31]);
    expect(generateRush(data.training, [], 7)).toEqual([]);
  });

  it("only uses modifiers that change the recipe", () => {
    for (let seed = 1; seed < 60; seed++) {
      for (const o of generateRush(data.training, keys, seed)) {
        for (const m of o.modifiers) expect(applies(m, o.recipe), `${seed} ${o.recipe.key} ${m.key}`).toBe(true);
      }
    }
  });

  it("applies modifiers to the target recipe", () => {
    const mods = Object.fromEntries(data.training.rush_modifiers.map((m) => [m.key, m]));
    const noOnion = applyModifiers(classic, [mods.no_onion]);
    expect(noOnion.layers!.some((l) => l.asset === "onion")).toBe(false);
    const cheesy = applyModifiers(classic, [mods.extra_cheese]);
    expect(cheesy.layers!.find((l) => l.asset === "cheese_cheddar")!.qty).toBe(2);
    const lim = recipe("limonana");
    expect(applyModifiers(lim, [mods.less_ice]).steps!.find((s) => s.item === "ice")!.level).toBe("less");
    expect(applies(mods.less_ice, classic)).toBe(false);
    expect(applies(mods.no_onion, lim)).toBe(false);
    expect(applies({ key: "x", label: { ar: "", en: "" } }, classic)).toBe(false);
    const addNew = applyModifiers(classic, [{ key: "egg", label: { ar: "", en: "" }, add: [{ asset: "egg", after: "patty_beef" }] }]);
    expect(addNew.layers!.map((l) => l.asset).indexOf("egg")).toBe(addNew.layers!.map((l) => l.asset).indexOf("patty_beef") + 1);
    const addTop = applyModifiers(classic, [{ key: "egg", label: { ar: "", en: "" }, add: [{ asset: "egg" }] }]);
    expect(addTop.layers!.at(-2)!.asset).toBe("egg");
  });
});
