import { describe, expect, it } from "vitest";
import {
  Attempt,
  badges,
  newBadges,
  readiness,
  recipeProgress,
  streakDays,
  trainingChoices,
  SPEEDY_SECONDS,
} from "@/engine/training/progress";
import { shuffle, rng } from "@/engine/random";
import { manifest, recipe, seedData } from "../helpers";

const training = seedData.training;
const laith = seedData.staff.find((s) => s.key === "laith")!;
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 2, 10);

let n = 0;
const at = (over: Partial<Attempt>): Attempt =>
  Attempt.parse({ id: `a${n++}`, staff: "laith", recipe: "classic", level: "learn", score: 100, stars: 3, mistakes: 0, seconds: 30, at: T0, ...over });

describe("training progress", () => {
  it("counts a recipe's levels: learn done, practice/rush only when passed", () => {
    const list = [
      at({ level: "learn" }),
      at({ level: "practice", score: 70, stars: 1, mistakes: 2 }),
      at({ level: "rush", score: 90, stars: 2, seconds: 31 }),
      at({ level: "rush", score: 95, stars: 3, seconds: 22 }),
      at({ level: "rush", score: 40, stars: 0, seconds: 12 }),
    ];
    const p = recipeProgress(training, list, "laith", "classic");
    expect(p).toMatchObject({ learn: true, practice: false, rush: true, done: 2, mastered: false, best: 95, bestSeconds: 22, attempts: 5 });
    const none = recipeProgress(training, [], "laith", "classic");
    expect(none).toMatchObject({ done: 0, best: null, bestSeconds: null });
  });

  it("computes readiness over assigned recipes and points to the next one", () => {
    const list = [at({ level: "learn" }), at({ level: "practice", score: 85 }), at({ level: "rush", score: 90 })];
    const r = readiness(training, laith, list);
    expect(r.total).toBe(laith.assigned.length);
    expect(r.mastered).toBe(1);
    expect(r.percent).toBe(Math.round((3 / (laith.assigned.length * 3)) * 100));
    expect(r.next).toBe(laith.assigned.find((k) => k !== "classic"));
    const empty = readiness(training, { ...laith, assigned: ["nope"] }, list);
    expect(empty).toMatchObject({ percent: 0, total: 0, next: null });
  });

  it("counts a streak of consecutive days ending today or yesterday", () => {
    const list = [at({ at: T0 }), at({ at: T0 - DAY }), at({ at: T0 - 2 * DAY }), at({ at: T0 - 4 * DAY })];
    expect(streakDays(list, "laith", T0)).toBe(3);
    expect(streakDays(list, "laith", T0 + DAY)).toBe(3);
    expect(streakDays(list, "laith", T0 + 2 * DAY)).toBe(0);
    expect(streakDays(list, "rahaf", T0)).toBe(0);
  });

  it("awards badges and reports only the new ones", () => {
    const before = badges(training, laith, []);
    expect(before.every((b) => !b.earned)).toBe(true);
    const perfect = Array.from({ length: 10 }, () => at({ level: "practice", score: 100 }));
    const rush = ["s1", "s1", "s1"].map((session) => at({ level: "rush", session, score: 100, stars: 3, seconds: SPEEDY_SECONDS }));
    const after = badges(training, laith, [at({ level: "learn" }), ...perfect, ...rush]);
    const got = Object.fromEntries(after.map((b) => [b.key, b.earned]));
    expect(got).toMatchObject({ first_build: true, mastered_one: true, speedy: true, flawless_10: true, rush_hero: true, whole_menu: false });
    expect(after.find((b) => b.key === "mastered_one")?.recipe).toBe("classic");
    expect(newBadges(before, after).map((b) => b.key)).toContain("rush_hero");
    expect(newBadges(after, after)).toEqual([]);
    const yazan = seedData.staff.find((s) => s.key === "yazan")!;
    const all = yazan.assigned.flatMap((k) =>
      (["learn", "practice", "rush"] as const).map((level) => at({ staff: "yazan", recipe: k, level, score: 100 })),
    );
    expect(badges(training, yazan, all).find((b) => b.key === "whole_menu")?.earned).toBe(true);
  });

  it("offers every recipe layer plus a few distractors, deterministically", () => {
    const classic = recipe("classic");
    const a = trainingChoices(manifest, [classic], 42);
    const used = new Set(classic.layers!.map((l) => l.asset));
    expect([...used].every((x) => a.includes(x))).toBe(true);
    expect(a.length).toBe(used.size + 3);
    expect(a.every((x) => manifest.burger[x]?.category !== "stage")).toBe(true);
    expect(trainingChoices(manifest, [classic], 42)).toEqual(a);
    expect(trainingChoices(manifest, [classic], 42, 0).length).toBe(used.size);
  });

  it("shuffles without losing items", () => {
    const s = shuffle(rng(1), [1, 2, 3, 4, 5]);
    expect([...s].sort()).toEqual([1, 2, 3, 4, 5]);
  });
});
