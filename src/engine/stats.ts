/**
 * Dashboard numbers from orders (pure): today vs last week, average ticket,
 * orders by hour, top add-ons, upsell acceptance and its ticket lift.
 */
import type { Catalog } from "./catalog";
import { localDayStart } from "./history";
import { matchPreset, type Order, type OrderItem } from "./order";
import { proteinCount } from "./stack";
import type { I18nText } from "./types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export interface AddonStat {
  key: string;
  name: I18nText | null;
  /** "double" and "meal" are special rows. */
  kind: "ingredient" | "double" | "meal";
  share: number;
}

export interface DashboardStats {
  today: { orders: number; revenue: number; avgTicket: number };
  /** Same weekday last week, up to the same time of day. */
  lastWeek: { orders: number; avgTicket: number };
  /**
   * The latest earlier day that had orders (`daysAgo` 1 = yesterday), with
   * the order count of the same weekday a week before it, up to the time of
   * that day's last order: a day that was cut short is compared like with
   * like. Only set while today has no orders yet (before opening, or the
   * first visit in days), so the dashboard has real numbers to show instead
   * of a row of zeros. Null otherwise.
   */
  lastDay: { start: number; daysAgo: number; orders: number; revenue: number; avgTicket: number; lastWeekOrders: number } | null;
  avgTicket14: number;
  /** Average orders per local hour over the past days (index 0–23). */
  byHour: number[];
  peak: { from: number; to: number } | null;
  addons: AddonStat[];
  upsell: { double: number; meal: number };
  /** How much bigger tickets are when they include a double (ratio − 1). */
  doubleLift: number;
  bestSellers: { key: string; name: I18nText | null; count: number }[];
  recent: Order[];
}

const burgersOf = (o: Order) => o.items.filter((i): i is Extract<OrderItem, { type: "burger" }> => i.type === "burger");
const pct = (a: number, b: number) => (b > 0 ? a / b : 0);
const avg = (xs: readonly number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function dashboardStats(cat: Catalog, all: readonly Order[], now: number, tzOffsetMin = 0, days = 14): DashboardStats {
  const orders = all.filter((o) => o.status !== "cancelled");
  const today0 = localDayStart(now, tzOffsetMin);
  const sinceMidnight = now - today0;
  const today = orders.filter((o) => o.created_at >= today0 && o.created_at <= now);
  const lw0 = today0 - 7 * DAY;
  const lastWeek = orders.filter((o) => o.created_at >= lw0 && o.created_at <= lw0 + sinceMidnight);

  let lastDay: DashboardStats["lastDay"] = null;
  if (!today.length) {
    const latest = orders.reduce((m, o) => (o.created_at < today0 && o.created_at > m ? o.created_at : m), -Infinity);
    if (Number.isFinite(latest)) {
      const start = localDayStart(latest, tzOffsetMin);
      const day = orders.filter((o) => o.created_at >= start && o.created_at < start + DAY);
      lastDay = {
        start,
        daysAgo: Math.round((today0 - start) / DAY),
        orders: day.length,
        revenue: day.reduce((n, o) => n + o.total, 0),
        avgTicket: Math.round(avg(day.map((o) => o.total))),
        lastWeekOrders: orders.filter((o) => o.created_at >= start - 7 * DAY && o.created_at <= latest - 7 * DAY).length,
      };
    }
  }
  // The averages look back from today. When the newest orders are older than
  // yesterday they look back from that last day instead, so a demo reopened
  // weeks later still has a chart, best sellers and a two-week average.
  const until = lastDay ? lastDay.start + DAY : today0;
  const window = orders.filter((o) => o.created_at >= until - days * DAY && o.created_at < until);

  // Orders by local hour, averaged over the days that had orders.
  const counts = Array.from({ length: 24 }, () => 0);
  const activeDays = new Set<number>();
  for (const o of window) {
    const local = o.created_at - tzOffsetMin * 60_000;
    counts[Math.floor((((local % DAY) + DAY) % DAY) / HOUR)]! += 1;
    activeDays.add(localDayStart(o.created_at, tzOffsetMin));
  }
  const byHour = counts.map((c) => (activeDays.size ? c / activeDays.size : 0));
  let peak: DashboardStats["peak"] = null;
  let best = 0;
  for (let h = 0; h < 23; h++) {
    const v = byHour[h]! + byHour[h + 1]!;
    if (v > best) {
      best = v;
      peak = { from: h, to: h + 2 };
    }
  }

  // Add-ons and upsells over all burgers in the window (+ today).
  const pool = [...window, ...today];
  const burgers = pool.flatMap(burgersOf);
  const tally = new Map<string, number>();
  let doubles = 0;
  let meals = 0;
  for (const b of burgers) {
    if (proteinCount(cat, b.state) >= 2) doubles += 1;
    if (b.combo) meals += 1;
    const seen = new Set<string>();
    for (const l of b.state.layers) {
      const ing = cat.byAsset.get(l.asset)?.ingredient;
      if (!ing || seen.has(ing.key) || !["cheese", "extra", "sauce"].includes(ing.category)) continue;
      seen.add(ing.key);
      tally.set(ing.key, (tally.get(ing.key) ?? 0) + 1);
    }
  }
  const addons: AddonStat[] = [
    ...[...tally.entries()].map(([key, n]) => ({
      key,
      name: cat.ingredients.get(key)?.name ?? null,
      kind: "ingredient" as const,
      share: pct(n, burgers.length),
    })),
    { key: "double", name: null, kind: "double" as const, share: pct(doubles, burgers.length) },
    { key: "meal", name: null, kind: "meal" as const, share: pct(meals, burgers.length) },
  ]
    .sort((a, b) => b.share - a.share)
    .slice(0, 5);

  // Compare like with like: single-burger orders with and without a double.
  const singles = pool.filter((o) => o.items.length === 1 && burgersOf(o).length === 1 && o.items[0]!.qty === 1);
  const isDouble = (o: Order) => proteinCount(cat, burgersOf(o)[0]!.state) >= 2;
  const withDouble = singles.filter(isDouble).map((o) => o.total);
  const without = singles.filter((o) => !isDouble(o)).map((o) => o.total);
  const doubleLift = avg(without) > 0 && withDouble.length ? avg(withDouble) / avg(without) - 1 : 0;

  const sellers = new Map<string, number>();
  for (const b of burgers) {
    const key = matchPreset(cat, b.state)?.key ?? "custom";
    sellers.set(key, (sellers.get(key) ?? 0) + b.qty);
  }
  const bestSellers = [...sellers.entries()]
    .map(([key, count]) => ({ key, count, name: cat.data.presets.find((p) => p.key === key)?.name ?? null }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);

  return {
    today: {
      orders: today.length,
      revenue: today.reduce((n, o) => n + o.total, 0),
      avgTicket: Math.round(avg(today.map((o) => o.total))),
    },
    lastWeek: { orders: lastWeek.length, avgTicket: Math.round(avg(lastWeek.map((o) => o.total))) },
    lastDay,
    avgTicket14: Math.round(avg(window.map((o) => o.total))),
    byHour,
    peak,
    addons,
    upsell: { double: pct(doubles, burgers.length), meal: pct(meals, burgers.length) },
    doubleLift,
    bestSellers,
    recent: [...all].sort((a, b) => b.created_at - a.created_at).slice(0, 8),
  };
}
