/**
 * Demo history: ~two weeks of realistic orders and training attempts so the
 * dashboard looks alive on first run. Deterministic for a given seed.
 */
import type { Catalog } from "./catalog";
import { stackBuilder } from "./catalog";
import { buildOrder, type Order, type OrderMode } from "./order";
import type { CartItem } from "./pricing";
import { rng, type Rng } from "./random";
import { fromLayers, proteinCount, setProteinCount } from "./stack";
import { surpriseBurger } from "./surprise";
import type { StaffProfile } from "./types";
import { starsFor } from "./training/score";
import type { Attempt, LevelKey } from "./training/progress";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const MIN = 60_000;

/** Orders per opening hour (12:00 → 23:00), shaped like a burger place's day. */
const HOUR_WEIGHTS: Record<number, number> = { 12: 6, 13: 9, 14: 8, 15: 5, 16: 4, 17: 5, 18: 7, 19: 10, 20: 14, 21: 15, 22: 11, 23: 6 };
/** Thursday–Saturday are busier (index = getUTCDay of the local day). */
const WEEKDAY = [0.95, 0.85, 0.9, 0.95, 1.25, 1.3, 1.1];
const NAMES = ["سند", "ليلى", "عمر", "رهف", "يزن", "نور", "Sam", "Dana", "حمزة", "تالا", "Omar", "جود", "Lina", "كرم"];

export interface HistoryOptions {
  seed: number;
  now: number;
  days?: number;
  /** Local time zone offset (Date#getTimezoneOffset, minutes). */
  tzOffsetMin?: number;
  ordersPerDay?: number;
  startNumber?: number;
}

function weighted<T>(r: Rng, items: readonly [T, number][]): T {
  const total = items.reduce((n, [, w]) => n + w, 0);
  let x = r() * total;
  for (const [v, w] of items) {
    x -= w;
    if (x <= 0) return v;
  }
  return items[items.length - 1]![0];
}

/** Local midnight (as epoch ms) of the day containing `t`. */
export function localDayStart(t: number, tzOffsetMin = 0): number {
  const shifted = t - tzOffsetMin * MIN;
  return shifted - (((shifted % DAY) + DAY) % DAY) + tzOffsetMin * MIN;
}

function randomBurgerItem(cat: Catalog, r: Rng, id: string): CartItem {
  const builder = stackBuilder(cat.data)!;
  const presets = cat.data.presets.filter((p) => p.builder === builder.key);
  let state =
    presets.length && r() < 0.7
      ? fromLayers(weighted(r, presets.map((p, i) => [p, i === 0 ? 3 : 1.6] as [typeof p, number])).layers, builder.key)
      : surpriseBurger(cat, Math.floor(r() * 1e9));
  // "Make it a double" is accepted about a third of the time.
  if (proteinCount(cat, state) === 1 && r() < 0.34) state = setProteinCount(cat, builder, state, 2);
  const combo = cat.data.combos.length && r() < 0.42 ? cat.data.combos[0]!.key : null;
  return { id, type: "burger", state, qty: r() < 0.9 ? 1 : 2, combo };
}

export function generateOrders(cat: Catalog, opts: HistoryOptions): Order[] {
  const r = rng(opts.seed);
  const days = opts.days ?? 14;
  const tz = opts.tzOffsetMin ?? 0;
  const perDay = opts.ordersPerDay ?? 70;
  const today = localDayStart(opts.now, tz);
  const out: Order[] = [];
  const totalWeight = Object.values(HOUR_WEIGHTS).reduce((a, b) => a + b, 0);
  for (let d = days - 1; d >= 0; d--) {
    const dayStart = today - d * DAY;
    const weekday = new Date(dayStart - tz * MIN + 12 * HOUR).getUTCDay();
    const dayCount = Math.round(perDay * WEEKDAY[weekday]! * (0.85 + r() * 0.3));
    // Order numbers restart every day, like a real restaurant.
    let number = opts.startNumber ?? 1;
    for (const [h, w] of Object.entries(HOUR_WEIGHTS)) {
      const n = Math.round((dayCount * w) / totalWeight + (r() - 0.5));
      for (let i = 0; i < n; i++) {
        const t = dayStart + Number(h) * HOUR + Math.floor(r() * HOUR);
        if (t > opts.now - 20 * MIN) continue;
        const burgers = weighted(r, [
          [1, 70],
          [2, 22],
          [3, 8],
        ]);
        const items: CartItem[] = Array.from({ length: burgers }, (_, k) => randomBurgerItem(cat, r, `h${d}-${number}b${k}`));
        if (cat.data.sides.length && r() < 0.3) {
          items.push({ id: `h${d}-${number}s`, type: "side", key: cat.data.sides[Math.floor(r() * cat.data.sides.length)]!.key, qty: 1 });
        }
        const mode = weighted<OrderMode>(r, [
          ["pickup", 45],
          ["dine_in", 35],
          ["delivery", 20],
        ]);
        const res = buildOrder(cat, {
          id: `h${opts.seed.toString(36)}-${d}-${number}`,
          number,
          now: t,
          mode,
          customer: NAMES[Math.floor(r() * NAMES.length)]!,
          items,
        });
        if (!res.ok) continue;
        const prep = t + (1 + Math.floor(r() * 3)) * MIN;
        const ready = prep + (5 + Math.floor(r() * 9)) * MIN;
        out.push({
          ...res.order,
          status: "done",
          status_at: { new: t, preparing: prep, ready, done: ready + (2 + Math.floor(r() * 4)) * MIN },
          source: "history",
        });
        number += 1;
      }
    }
  }
  return out.sort((a, b) => a.created_at - b.created_at);
}

/**
 * Practice history per staff member: skill grows over the days; strong
 * staff reach rush hour, new hires are still learning.
 */
export function generateAttempts(cat: Catalog, staff: readonly StaffProfile[], opts: HistoryOptions): Attempt[] {
  const r = rng(opts.seed ^ 0x5bd1e995);
  const days = opts.days ?? 14;
  const tz = opts.tzOffsetMin ?? 0;
  const today = localDayStart(opts.now, tz);
  const recipes = new Set(cat.data.training.recipes.map((x) => x.key));
  const out: Attempt[] = [];
  const pass = (lv: LevelKey) => cat.data.training.levels.find((l) => l.key === lv)?.pass_score ?? 0;
  staff.forEach((s, si) => {
    const talent = s.role === "new" ? 0.45 : ([0.95, 0.8, 0.7, 0.85][si % 4] ?? 0.8);
    // New hires joined recently.
    const firstDay = s.role === "new" ? Math.min(days - 1, 5) : days - 1;
    const assigned = s.assigned.filter((k) => recipes.has(k));
    // Where each recipe is: 0 = not started … 3 = mastered.
    const stage = new Map<string, number>(assigned.map((k) => [k, 0]));
    for (let d = firstDay; d >= 0; d--) {
      if (r() < 0.3) continue; // days off
      const sessions = 1 + Math.floor(r() * 3);
      for (let k = 0; k < sessions; k++) {
        const pickable = assigned.filter((key) => (stage.get(key) ?? 0) < 3 || r() < 0.2);
        const recipe = pickable[Math.floor(r() * pickable.length)];
        if (!recipe) continue;
        const st = stage.get(recipe) ?? 0;
        const level: LevelKey = st === 0 ? "learn" : st === 1 ? "practice" : "rush";
        const progress = (days - d) / days;
        const mean = 40 + talent * 48 + progress * 10;
        const score = Math.max(20, Math.min(100, Math.round(mean + (r() - 0.5) * 24)));
        const at = today - d * DAY + (14 + Math.floor(r() * 8)) * HOUR + Math.floor(r() * HOUR);
        if (at > opts.now) continue;
        out.push({
          id: `t${opts.seed.toString(36)}-${s.key}-${out.length}`,
          staff: s.key,
          recipe,
          level,
          ...(level === "rush" ? { session: `rs-${s.key}-${d}-${k}` } : {}),
          score,
          stars: starsFor(score),
          mistakes: score >= 95 ? 0 : Math.ceil((100 - score) / 12),
          hints: level === "practice" ? Math.floor(r() * 3) : 0,
          seconds: level === "rush" ? Math.round(22 + (1 - talent) * 25 + r() * 10) : Math.round(40 + r() * 60),
          at,
          source: "history",
        });
        // Learn always counts; practice/rush move on when passed.
        if (level === "learn" || score >= pass(level)) stage.set(recipe, st + 1);
      }
    }
  });
  return out.sort((a, b) => a.at - b.at);
}
