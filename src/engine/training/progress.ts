/**
 * Training progress: attempts → per-recipe levels, readiness, streaks and
 * badges. Pure, so the trainee's phone and the manager's dashboard agree.
 */
import { z } from "zod";
import type { PackManifest } from "../pack";
import type { StaffProfile, Training, TrainingRecipe } from "../types";
import { rng, shuffle } from "../random";

export const LevelKey = z.enum(["learn", "practice", "rush"]);
export type LevelKey = z.infer<typeof LevelKey>;

export const Attempt = z.object({
  id: z.string(),
  staff: z.string(),
  /** Recipe trained (rush: the recipe of this order). */
  recipe: z.string(),
  level: LevelKey,
  /** Rush session id (orders of one session share it). */
  session: z.string().optional(),
  score: z.number().min(0).max(100),
  stars: z.number().int().min(0).max(3),
  mistakes: z.number().int().min(0),
  hints: z.number().int().min(0).default(0),
  seconds: z.number().min(0),
  at: z.number(),
  source: z.enum(["demo", "history"]).default("demo"),
});
export type Attempt = z.infer<typeof Attempt>;

export interface RecipeProgress {
  recipe: string;
  learn: boolean;
  practice: boolean;
  rush: boolean;
  /** 0–3 levels done. */
  done: number;
  mastered: boolean;
  best: number | null;
  bestSeconds: number | null;
  attempts: number;
}

function passScore(training: Training, level: LevelKey): number {
  return training.levels.find((l) => l.key === level)?.pass_score ?? 0;
}

export function recipeProgress(training: Training, attempts: readonly Attempt[], staff: string, recipe: string): RecipeProgress {
  const mine = attempts.filter((a) => a.staff === staff && a.recipe === recipe);
  const passed = (level: LevelKey) => mine.some((a) => a.level === level && a.score >= passScore(training, level));
  const learn = mine.some((a) => a.level === "learn");
  const practice = passed("practice");
  const rush = passed("rush");
  const scored = mine.filter((a) => a.level !== "learn");
  const rushTimes = mine.filter((a) => a.level === "rush" && a.score >= passScore(training, "rush")).map((a) => a.seconds);
  return {
    recipe,
    learn,
    practice,
    rush,
    done: Number(learn) + Number(practice) + Number(rush),
    mastered: learn && practice && rush,
    best: scored.length ? Math.max(...scored.map((a) => a.score)) : null,
    bestSeconds: rushTimes.length ? Math.min(...rushTimes) : null,
    attempts: mine.length,
  };
}

export interface Readiness {
  /** 0–100: share of assigned levels done. */
  percent: number;
  mastered: number;
  total: number;
  recipes: RecipeProgress[];
  /** First assigned recipe that is not mastered yet. */
  next: string | null;
}

export function readiness(training: Training, staff: StaffProfile, attempts: readonly Attempt[]): Readiness {
  const keys = staff.assigned.filter((k) => training.recipes.some((r) => r.key === k));
  const recipes = keys.map((k) => recipeProgress(training, attempts, staff.key, k));
  const total = recipes.length;
  const done = recipes.reduce((n, r) => n + r.done, 0);
  return {
    percent: total ? Math.round((done / (total * 3)) * 100) : 0,
    mastered: recipes.filter((r) => r.mastered).length,
    total,
    recipes,
    next: recipes.find((r) => !r.mastered)?.recipe ?? null,
  };
}

const DAY = 86_400_000;
const dayIndex = (t: number, tzOffsetMin: number) => Math.floor((t - tzOffsetMin * 60_000) / DAY);

/** Consecutive days with at least one attempt, ending today (or yesterday). */
export function streakDays(attempts: readonly Attempt[], staff: string, now: number, tzOffsetMin = 0): number {
  const days = new Set(attempts.filter((a) => a.staff === staff).map((a) => dayIndex(a.at, tzOffsetMin)));
  let d = dayIndex(now, tzOffsetMin);
  if (!days.has(d)) d -= 1;
  let n = 0;
  while (days.has(d)) {
    n += 1;
    d -= 1;
  }
  return n;
}

export const BADGES = ["first_build", "mastered_one", "speedy", "flawless_10", "rush_hero", "whole_menu"] as const;
export type BadgeKey = (typeof BADGES)[number];

export interface Badge {
  key: BadgeKey;
  earned: boolean;
  /** For "mastered_one": which recipe. */
  recipe?: string;
}

/** Fast rush order threshold for the "speedy" badge. */
export const SPEEDY_SECONDS = 25;

export function badges(training: Training, staff: StaffProfile, attempts: readonly Attempt[]): Badge[] {
  const mine = attempts.filter((a) => a.staff === staff.key);
  const ready = readiness(training, staff, attempts);
  const firstMastered = ready.recipes.find((r) => r.mastered)?.recipe;
  const perfect = mine.filter((a) => a.level !== "learn" && a.mistakes === 0).length;
  const sessions = new Map<string, Attempt[]>();
  for (const a of mine) if (a.level === "rush" && a.session) sessions.set(a.session, [...(sessions.get(a.session) ?? []), a]);
  const heroSession = [...sessions.values()].some((s) => s.length >= 3 && s.every((a) => a.stars === 3));
  const earned: Record<BadgeKey, boolean> = {
    first_build: mine.some((a) => a.level === "learn"),
    mastered_one: Boolean(firstMastered),
    speedy: mine.some((a) => a.level === "rush" && a.score >= passScore(training, "rush") && a.seconds <= SPEEDY_SECONDS),
    flawless_10: perfect >= 10,
    rush_hero: heroSession,
    whole_menu: ready.total > 0 && ready.mastered === ready.total,
  };
  return BADGES.map((key) => ({ key, earned: earned[key], ...(key === "mastered_one" && firstMastered ? { recipe: firstMastered } : {}) }));
}

/** Badges earned by `after` that were not earned by `before`. */
export function newBadges(before: readonly Badge[], after: readonly Badge[]): Badge[] {
  return after.filter((b) => b.earned && !before.find((x) => x.key === b.key)?.earned);
}

/**
 * Layer choices for a training screen: every layer the recipes use, plus a
 * few look-alike distractors from the same categories, in a stable order.
 */
export function trainingChoices(
  manifest: PackManifest,
  recipes: readonly TrainingRecipe[],
  seed: number,
  distractors = 3,
): string[] {
  const used = [...new Set(recipes.flatMap((r) => (r.layers ?? []).map((l) => l.asset)))];
  const cats = new Set(used.map((a) => manifest.burger[a]?.category).filter(Boolean));
  const r = rng(seed);
  const pool = shuffle(
    r,
    Object.entries(manifest.burger)
      .filter(([k, v]) => !used.includes(k) && cats.has(v.category) && v.category !== "stage")
      .map(([k]) => k),
  );
  return shuffle(r, [...used, ...pool.slice(0, distractors)]);
}
