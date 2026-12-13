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
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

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
    const yesterday = morning.filter((o) => o.created_at >= today0 - DAY && o.created_at < today0);
    const revenue = yesterday.reduce((n, o) => n + o.total, 0);
    const lastAt = Math.max(...yesterday.map((o) => o.created_at));
    expect(yesterday.length).toBeGreaterThan(40);

    const s = dashboardStats(cat, morning, MORNING, TZ);
    expect(s.today.orders).toBe(0);
    // That day's own numbers, to the unit: not the whole history's, not two days' worth.
    const expected = {
      start: today0 - DAY,
      daysAgo: 1,
      orders: yesterday.length,
      revenue,
      avgTicket: Math.round(revenue / yesterday.length),
      lastWeekOrders: morning.filter((o) => o.created_at >= today0 - 8 * DAY && o.created_at <= lastAt - 7 * DAY).length,
    };
    expect(s.lastDay).toEqual(expected);
    expect(expected.lastWeekOrders).toBeGreaterThan(40);
    expect(expected.lastWeekOrders).not.toBe(expected.orders);

    // An order stamped later than now (a clock that jumped) is neither today nor the last day.
    const ahead = { ...morning.at(-1)!, id: "ahead", created_at: MORNING + HOUR };
    expect(dashboardStats(cat, [...morning, ahead], MORNING, TZ).lastDay).toEqual(expected);
    // An order at midnight sharp already belongs to today.
    const midnight = dashboardStats(cat, [...morning, { ...morning.at(-1)!, id: "midnight", created_at: today0 }], MORNING, TZ);
    expect(midnight.today.orders).toBe(1);
    expect(midnight.lastDay).toBeNull();

    // Not needed once today has orders, and absent when there are none at all.
    expect(dashboardStats(cat, orders, NOW, TZ).lastDay).toBeNull();
    expect(dashboardStats(cat, [], NOW, TZ).lastDay).toBeNull();
  });

  it("compares a day that was cut short with the same hours a week before", () => {
    // The history was made on Wednesday at 21:30 and stops there. Thursday 09:30: yesterday is a short day.
    const wed0 = localDayStart(NOW, TZ);
    const lastAt = orders.at(-1)!.created_at;
    const s = dashboardStats(cat, orders, NOW + 12 * HOUR, TZ);
    expect(s.lastDay!.daysAgo).toBe(1);
    expect(s.lastDay!.orders).toBe(orders.filter((o) => o.created_at >= wed0).length);
    const sameHours = orders.filter((o) => o.created_at >= wed0 - 7 * DAY && o.created_at <= lastAt - 7 * DAY).length;
    const wholeDay = orders.filter((o) => o.created_at >= wed0 - 7 * DAY && o.created_at < wed0 - 6 * DAY).length;
    expect(s.lastDay!.lastWeekOrders).toBe(sameHours);
    // The busy late evening of the week before is left out, or the short day would look like a collapse.
    expect(wholeDay - sameHours).toBeGreaterThan(10);
    expect(Math.abs(s.lastDay!.orders / sameHours - 1)).toBeLessThan(0.35);
  });

  it("looks back from the last day with orders when the history is days or weeks old", () => {
    const wed0 = localDayStart(NOW, TZ);
    const after3 = dashboardStats(cat, orders, NOW + 3 * DAY, TZ);
    expect(after3.today.orders).toBe(0);
    expect(after3.lastDay).toMatchObject({ start: wed0, daysAgo: 3 });

    // Twenty days on, the two-week window before today is empty: the averages use the last two weeks that have orders.
    const after20 = dashboardStats(cat, orders, NOW + 20 * DAY, TZ);
    expect(after20.lastDay).toMatchObject({ start: wed0, daysAgo: 20 });
    const nextMorning = dashboardStats(cat, orders, wed0 + DAY + 9 * HOUR, TZ);
    expect(nextMorning.avgTicket14).toBeGreaterThan(3000);
    expect(nextMorning.peak).not.toBeNull();
    expect(nextMorning.bestSellers.length).toBeGreaterThan(0);
    expect(after20.avgTicket14).toBe(nextMorning.avgTicket14);
    expect(after20.byHour).toEqual(nextMorning.byHour);
    expect(after20.peak).toEqual(nextMorning.peak);
    expect(after20.bestSellers).toEqual(nextMorning.bestSellers);
    expect(after20.upsell).toEqual(nextMorning.upsell);
  });

  it("handles no orders and ignores cancelled ones", () => {
    const empty = dashboardStats(cat, [], NOW, TZ);
    expect(empty).toMatchObject({ today: { orders: 0, avgTicket: 0 }, peak: null, doubleLift: 0, recent: [] });
    expect(empty.upsell).toEqual({ double: 0, meal: 0 });
    const cancelled = orders.slice(-3).map((o) => ({ ...o, status: "cancelled" as const }));
    expect(dashboardStats(cat, cancelled, NOW, TZ).today.orders).toBe(0);
  });
});
