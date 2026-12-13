import { describe, expect, it } from "vitest";
import { generateAttempts, generateOrders, localDayStart } from "@/engine/history";
import { dashboardStats } from "@/engine/stats";
import { Order } from "@/engine/order";
import { Attempt, readiness } from "@/engine/training/progress";
import { buildCatalog } from "@/engine/catalog";
import { manifest, seedData } from "../helpers";

const cat = buildCatalog(seedData, manifest);
// Wednesday 2 Dec 2026, 21:30 local time in Amman (UTC+3 → offset −180).
const TZ = -180;
const NOW = Date.UTC(2026, 11, 2, 18, 30);
const opts = { seed: 7, now: NOW, tzOffsetMin: TZ };

describe("demo history", () => {
  const orders = generateOrders(cat, opts);

  it("finds local midnight in any time zone", () => {
    expect(localDayStart(NOW, TZ)).toBe(Date.UTC(2026, 11, 1, 21));
    expect(localDayStart(NOW)).toBe(Date.UTC(2026, 11, 2));
  });

  it("generates two weeks of valid, re-priced, finished orders that never reach the future", () => {
    expect(orders.length).toBeGreaterThan(14 * 40);
    for (const o of orders.slice(0, 50)) expect(Order.parse(o)).toEqual(o);
    expect(orders.every((o) => o.created_at <= NOW && o.status === "done" && o.source === "history")).toBe(true);
    expect(orders.every((o, i) => i === 0 || o.created_at >= orders[i - 1]!.created_at)).toBe(true);
    const day0 = localDayStart(NOW, TZ) - 13 * 86_400_000;
    expect(orders[0]!.created_at).toBeGreaterThanOrEqual(day0);
    expect(generateOrders(cat, opts)).toEqual(orders);
  });

  it("builds practice history where strong staff progress further", () => {
    const attempts = generateAttempts(cat, seedData.staff, opts);
    expect(attempts.length).toBeGreaterThan(10);
    for (const a of attempts.slice(0, 20)) expect(Attempt.parse(a)).toEqual(a);
    expect(attempts.every((a) => a.at <= NOW)).toBe(true);
    const laith = readiness(seedData.training, seedData.staff[0]!, attempts);
    const yazan = readiness(seedData.training, seedData.staff[2]!, attempts);
    expect(laith.percent).toBeGreaterThan(50);
    expect(yazan.percent).toBeLessThan(laith.percent);
    expect(yazan.mastered).toBeLessThan(yazan.total);
  });

  it("computes dashboard stats", () => {
    const s = dashboardStats(cat, orders, NOW, TZ);
    expect(s.today.orders).toBeGreaterThan(0);
    expect(s.today.avgTicket).toBeGreaterThan(3000);
    expect(s.lastWeek.orders).toBeGreaterThan(0);
    expect(s.byHour).toHaveLength(24);
    expect(s.byHour[4]).toBe(0);
    expect(s.peak!.from).toBeGreaterThanOrEqual(18);
    expect(s.addons.length).toBe(5);
    expect(s.addons[0]!.share).toBeGreaterThanOrEqual(s.addons[4]!.share);
    expect(s.upsell.double).toBeGreaterThan(0.15);
    expect(s.upsell.meal).toBeGreaterThan(0.2);
    expect(s.doubleLift).toBeGreaterThan(0.1);
    expect(s.doubleLift).toBeLessThan(0.6);
    expect(s.bestSellers[0]!.count).toBeGreaterThan(0);
    expect(s.recent).toHaveLength(8);
    expect(s.recent[0]!.created_at).toBeGreaterThanOrEqual(s.recent[1]!.created_at);
  });

  it("reports the last day with orders while today has none yet", () => {
    // 09:00 in Amman: the demo restaurant opens at noon, so today is still empty.
    const MORNING = Date.UTC(2026, 11, 2, 6, 0);
    const today0 = localDayStart(MORNING, TZ);
    const morning = generateOrders(cat, { seed: 7, now: MORNING, tzOffsetMin: TZ });
    const s = dashboardStats(cat, morning, MORNING, TZ);
    expect(s.today.orders).toBe(0);
    expect(s.lastDay).not.toBeNull();
    expect(s.lastDay!.start).toBe(today0 - 24 * 3_600_000);
    expect(s.lastDay!.daysAgo).toBe(1);
    expect(s.lastDay!.orders).toBe(morning.filter((o) => o.created_at >= today0 - 24 * 3_600_000 && o.created_at < today0).length);
    expect(s.lastDay!.orders).toBeGreaterThan(40);
    expect(s.lastDay!.avgTicket).toBeGreaterThan(3000);
    expect(s.lastDay!.revenue).toBeGreaterThan(s.lastDay!.avgTicket);
    expect(s.lastDay!.lastWeekOrders).toBeGreaterThan(0);

    // History made three days ago and nothing since: the last day is that one, not yesterday.
    const later = NOW + 3 * 24 * 3_600_000;
    const stale = dashboardStats(cat, orders, later, TZ);
    expect(stale.today.orders).toBe(0);
    expect(stale.lastDay!.start).toBe(localDayStart(NOW, TZ));
    expect(stale.lastDay!.daysAgo).toBe(3);

    // Not needed once today has orders, and absent when there are none at all.
    expect(dashboardStats(cat, orders, NOW, TZ).lastDay).toBeNull();
    expect(dashboardStats(cat, [], NOW, TZ).lastDay).toBeNull();
  });

  it("handles no orders and ignores cancelled ones", () => {
    const empty = dashboardStats(cat, [], NOW, TZ);
    expect(empty).toMatchObject({ today: { orders: 0, avgTicket: 0 }, peak: null, doubleLift: 0, recent: [] });
    expect(empty.upsell).toEqual({ double: 0, meal: 0 });
    const cancelled = orders.slice(-3).map((o) => ({ ...o, status: "cancelled" as const }));
    expect(dashboardStats(cat, cancelled, NOW, TZ).today.orders).toBe(0);
  });
});
