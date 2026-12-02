/**
 * Fills the dashboard with two weeks of generated demo history (orders and
 * training) — on first run and on demand from the admin "Data" section.
 */
import type { Catalog } from "@/engine/catalog";
import { generateAttempts, generateOrders, localDayStart } from "@/engine/history";
import { useDemo } from "@/store/demo";
import { useOrders } from "@/store/orders";
import { useTraining } from "@/store/training";

export function regenerateHistory(cat: Catalog, seed: number) {
  const now = Date.now();
  const tzOffsetMin = new Date().getTimezoneOffset();
  const opts = { seed, now, tzOffsetMin };
  const orders = generateOrders(cat, opts);
  const today = localDayStart(now, tzOffsetMin);
  const todays = orders.filter((o) => o.created_at >= today);
  const next = Math.max(0, ...todays.map((o) => o.number)) + 1;
  useOrders.getState().setHistory(orders, next);
  useTraining.getState().setHistory(generateAttempts(cat, useDemo.getState().data.staff, opts));
}

/** First run: generate history once, when the device has none yet. */
export function ensureHistory(cat: Catalog) {
  const hasHistory = useOrders.getState().orders.some((o) => o.source === "history");
  if (hasHistory) return;
  regenerateHistory(cat, Math.floor(Math.random() * 1e9));
}
