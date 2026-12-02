/**
 * Training score: compare what the trainee built with the restaurant's recipe.
 *
 * Each recipe step that is present earns `correct_layer`; then penalties:
 * a step present but out of order → `wrong_order`, wrong quantity (or ml
 * outside the tolerance, or wrong ice level) → `wrong_qty`, a step not there
 * at all → `missing` (instead of the points), anything not in the recipe →
 * `extra`, each hint → `hint_used`. Rush hour adds seconds left × bonus.
 * Score = points / (steps × correct_layer), as 0–100.
 */
import type { I18nText, Training, TrainingRecipe } from "../types";

export type Scoring = Training["scoring"];

export type MistakeKind = "wrong_order" | "wrong_qty" | "missing" | "extra";

export interface Mistake {
  kind: MistakeKind;
  /** Index in the recipe steps (for missing / wrong order / qty). */
  step?: number;
  /** What it is about: an asset, a liquid or a topping key. */
  item: string;
  expected?: number | string;
  actual?: number | string;
  tip?: I18nText;
  points: number;
}

export interface ScoreResult {
  score: number;
  points: number;
  max: number;
  correct: number;
  mistakes: Mistake[];
  hintsUsed: number;
  timeBonus: number;
  stars: 0 | 1 | 2 | 3;
}

export interface ScoreOptions {
  hintsUsed?: number;
  secondsLeft?: number;
  /** Only rush hour gives a time bonus. */
  timeBonus?: boolean;
}

/* ------------------------------------------------------------ generic match */

interface Step {
  id: string;
  /** quantity (layers) or ml or ice level */
  amount: number | string;
  tolerance?: number;
  tip?: I18nText;
  item: string;
}

/** Longest common subsequence on ids; returns matched [recipeIdx, attemptIdx]. */
function lcs(a: readonly string[], b: readonly string[]): [number, number][] {
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  const pairs: [number, number][] = [];
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    if (a[i - 1] === b[j - 1]) {
      pairs.push([i - 1, j - 1]);
      i--;
      j--;
    } else if (dp[i - 1][j] > dp[i][j - 1]) i--;
    else j--; // on ties keep the recipe step: the earlier recipe step is the one flagged
  }
  return pairs.reverse();
}

function amountOk(expected: Step, actual: Step): boolean {
  if (typeof expected.amount === "number" && typeof actual.amount === "number") {
    return Math.abs(expected.amount - actual.amount) <= (expected.tolerance ?? 0);
  }
  return expected.amount === actual.amount;
}

export function starsFor(score: number): 0 | 1 | 2 | 3 {
  if (score >= 95) return 3;
  if (score >= 80) return 2;
  if (score >= 50) return 1;
  return 0;
}

function scoreSteps(recipe: Step[], attempt: Step[], scoring: Scoring, opts: ScoreOptions): ScoreResult {
  const pairs = lcs(
    recipe.map((s) => s.id),
    attempt.map((s) => s.id),
  );
  const matchedR = new Map<number, { j: number; inOrder: boolean }>();
  const usedA = new Set<number>();
  for (const [i, j] of pairs) {
    matchedR.set(i, { j, inOrder: true });
    usedA.add(j);
  }
  // Present but out of order
  recipe.forEach((s, i) => {
    if (matchedR.has(i)) return;
    const j = attempt.findIndex((a, idx) => !usedA.has(idx) && a.id === s.id);
    if (j >= 0) {
      matchedR.set(i, { j, inOrder: false });
      usedA.add(j);
    }
  });

  const mistakes: Mistake[] = [];
  let points = 0;
  let correct = 0;
  recipe.forEach((s, i) => {
    const m = matchedR.get(i);
    if (!m) {
      points += scoring.missing;
      mistakes.push({ kind: "missing", step: i, item: s.item, expected: s.amount, tip: s.tip, points: scoring.missing });
      return;
    }
    points += scoring.correct_layer;
    const a = attempt[m.j];
    let clean = true;
    if (!m.inOrder) {
      clean = false;
      points += scoring.wrong_order;
      mistakes.push({ kind: "wrong_order", step: i, item: s.item, tip: s.tip, points: scoring.wrong_order });
    }
    if (!amountOk(s, a)) {
      clean = false;
      points += scoring.wrong_qty;
      mistakes.push({
        kind: "wrong_qty",
        step: i,
        item: s.item,
        expected: s.amount,
        actual: a.amount,
        tip: s.tip,
        points: scoring.wrong_qty,
      });
    }
    if (clean) correct++;
  });
  attempt.forEach((a, j) => {
    if (usedA.has(j)) return;
    points += scoring.extra;
    mistakes.push({ kind: "extra", item: a.item, actual: a.amount, points: scoring.extra });
  });

  const hintsUsed = opts.hintsUsed ?? 0;
  points += hintsUsed * scoring.hint_used;
  const timeBonus = opts.timeBonus ? Math.max(0, Math.floor(opts.secondsLeft ?? 0)) * scoring.time_bonus_per_sec_left : 0;
  points += timeBonus;

  const max = recipe.length * scoring.correct_layer;
  const score = max > 0 ? Math.max(0, Math.min(100, Math.round((points / max) * 100))) : 0;
  return { score, points, max, correct, mistakes, hintsUsed, timeBonus, stars: starsFor(score) };
}

/* ------------------------------------------------------------------- burger */

/** Collapse consecutive identical layers into {asset, qty}. */
export function runs(assets: readonly string[]): { asset: string; qty: number }[] {
  const out: { asset: string; qty: number }[] = [];
  for (const a of assets) {
    const last = out[out.length - 1];
    if (last && last.asset === a) last.qty++;
    else out.push({ asset: a, qty: 1 });
  }
  return out;
}

export function scoreBurger(
  recipe: TrainingRecipe,
  attempt: readonly string[],
  scoring: Scoring,
  opts: ScoreOptions = {},
): ScoreResult {
  const r: Step[] = (recipe.layers ?? []).map((l) => ({ id: l.asset, item: l.asset, amount: l.qty, tip: l.tip }));
  const a: Step[] = runs(attempt).map((x) => ({ id: x.asset, item: x.asset, amount: x.qty }));
  return scoreSteps(r, a, scoring, opts);
}

/** The recipe as a flat list of layers (qty expanded), bottom → top. */
export function expandLayers(recipe: TrainingRecipe): string[] {
  return (recipe.layers ?? []).flatMap((l) => Array.from({ length: l.qty }, () => l.asset));
}

export interface NextLayer {
  /** recipe step index */
  step: number;
  asset: string;
  /** how many of this step are still to place (including this one) */
  remaining: number;
  qty: number;
  tip?: I18nText;
}

/**
 * Where the trainee is in the recipe, assuming what's placed so far is
 * correct. Null when the recipe is complete.
 */
export function nextLayer(recipe: TrainingRecipe, placedCount: number): NextLayer | null {
  let n = placedCount;
  const layers = recipe.layers ?? [];
  for (let i = 0; i < layers.length; i++) {
    if (n < layers[i].qty) return { step: i, asset: layers[i].asset, remaining: layers[i].qty - n, qty: layers[i].qty, tip: layers[i].tip };
    n -= layers[i].qty;
  }
  return null;
}

/** Live check for Learn/Practice: is `asset` the right next layer? */
export function checkLayer(recipe: TrainingRecipe, placed: readonly string[], asset: string) {
  const flat = expandLayers(recipe);
  const prefixOk = placed.every((a, i) => flat[i] === a);
  const expected = nextLayer(recipe, placed.length);
  const ok = prefixOk && expected?.asset === asset;
  // On a mistake, prefer the tip of the step the trainee should be doing,
  // else the tip attached to the layer they tried to place.
  const ownTip = (recipe.layers ?? []).find((l) => l.asset === asset)?.tip;
  return { ok, expected, tip: ok ? undefined : (expected?.tip ?? ownTip) };
}

/* -------------------------------------------------------------------- drink */

export type DrinkAction =
  | { do: "fill"; liquid: string; ml: number }
  | { do: "add"; item: string; level: string }
  | { do: "top"; item: string };

function drinkStepId(s: { do: string; liquid?: string; item?: string }): string {
  return s.do === "fill" ? `fill:${s.liquid}` : `${s.do}:${s.item}`;
}

/** Merge consecutive pours of the same liquid; the last ice level wins. */
export function normalizeActions(actions: readonly DrinkAction[]): DrinkAction[] {
  const out: DrinkAction[] = [];
  for (const a of actions) {
    const last = out[out.length - 1];
    if (last && a.do === "fill" && last.do === "fill" && last.liquid === a.liquid) {
      out[out.length - 1] = { ...last, ml: last.ml + a.ml };
    } else if (last && a.do === "add" && last.do === "add" && last.item === a.item) {
      out[out.length - 1] = a;
    } else out.push(a);
  }
  return out;
}

export function scoreDrink(
  recipe: TrainingRecipe,
  actions: readonly DrinkAction[],
  scoring: Scoring,
  opts: ScoreOptions = {},
): ScoreResult {
  const r: Step[] = (recipe.steps ?? []).map((s) => ({
    id: drinkStepId(s),
    item: s.liquid ?? s.item ?? "",
    amount: s.do === "fill" ? (s.ml ?? 0) : s.do === "add" ? (s.level ?? "normal") : 1,
    tolerance: s.do === "fill" ? (s.tolerance_ml ?? Math.round((s.ml ?? 0) * 0.1)) : undefined,
    tip: s.tip,
  }));
  const a: Step[] = normalizeActions(actions).map((x) => ({
    id: drinkStepId(x),
    item: x.do === "fill" ? x.liquid : x.item,
    amount: x.do === "fill" ? Math.round(x.ml) : x.do === "add" ? x.level : 1,
  }));
  return scoreSteps(r, a, scoring, opts);
}

export function scoreAttempt(
  recipe: TrainingRecipe,
  attempt: readonly string[] | readonly DrinkAction[],
  scoring: Scoring,
  opts: ScoreOptions = {},
): ScoreResult {
  return recipe.steps
    ? scoreDrink(recipe, attempt as DrinkAction[], scoring, opts)
    : scoreBurger(recipe, attempt as string[], scoring, opts);
}
