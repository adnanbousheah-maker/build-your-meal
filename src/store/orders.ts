/**
 * Orders seen by this device: placed here, or received from other tabs and
 * devices (kitchen, dashboard). Persisted; synced by src/lib/sync.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { advanceOrder, ORDER_FLOW, Order, type OrderStatus } from "@/engine/order";
import { demoStorage } from "./storage";

const MAX_ORDERS = 2500;

type Listener = (order: Order) => void;
const listeners = new Set<Listener>();
/** Sync layer hook: called for every local change that other devices should see. */
export function onLocalOrderChange(fn: Listener) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const emit = (o: Order) => listeners.forEach((fn) => fn(o));

const rank = (s: OrderStatus) => (s === "cancelled" ? ORDER_FLOW.length : ORDER_FLOW.indexOf(s));
const lastChange = (o: Order) => Math.max(o.created_at, ...Object.values(o.status_at).map((v) => v ?? 0));

/** Two copies of the same order: keep the one that got further (or changed last). */
export function mergeOrder(a: Order, b: Order): Order {
  if (rank(b.status) !== rank(a.status)) return rank(b.status) > rank(a.status) ? b : a;
  return lastChange(b) > lastChange(a) ? b : a;
}

interface OrdersState {
  orders: Order[];
  nextNumber: number;
  /** Orders placed on this device (for "track my order"). */
  mine: string[];
  lastPlacedId: string | null;
  place: (order: Order) => void;
  /** Merge an order received from elsewhere. Returns true if anything changed. */
  receive: (order: Order) => boolean;
  advance: (id: string) => void;
  cancel: (id: string) => void;
  /** Replace the generated history; live numbering continues after today's last number. */
  setHistory: (orders: Order[], nextNumber: number) => void;
  clearLive: () => void;
}

export const useOrders = create<OrdersState>()(
  persist(
    (set, get) => ({
      orders: [],
      nextNumber: 101,
      mine: [],
      lastPlacedId: null,

      place: (order) => {
        set((s) => ({
          orders: [...s.orders.filter((o) => o.id !== order.id), order].slice(-MAX_ORDERS),
          nextNumber: Math.max(s.nextNumber, order.number + 1),
          mine: [...s.mine.slice(-50), order.id],
          lastPlacedId: order.id,
        }));
        emit(order);
      },

      receive: (order) => {
        const cur = get().orders.find((o) => o.id === order.id);
        const merged = cur ? mergeOrder(cur, order) : order;
        if (cur === merged) return false;
        set((s) => ({
          orders: cur ? s.orders.map((o) => (o.id === order.id ? merged : o)) : [...s.orders, merged].slice(-MAX_ORDERS),
          nextNumber: Math.max(s.nextNumber, merged.number + 1),
        }));
        return true;
      },

      advance: (id) => {
        const cur = get().orders.find((o) => o.id === id);
        if (!cur) return;
        const next = advanceOrder(cur, Date.now());
        if (next === cur) return;
        set((s) => ({ orders: s.orders.map((o) => (o.id === id ? next : o)) }));
        emit(next);
      },

      cancel: (id) => {
        const cur = get().orders.find((o) => o.id === id);
        if (!cur || cur.status === "done") return;
        const next: Order = { ...cur, status: "cancelled", status_at: { ...cur.status_at, cancelled: Date.now() } };
        set((s) => ({ orders: s.orders.map((o) => (o.id === id ? next : o)) }));
        emit(next);
      },

      setHistory: (history, nextNumber) =>
        set((s) => {
          const live = s.orders.filter((o) => o.source !== "history");
          return {
            orders: [...history, ...live].slice(-MAX_ORDERS),
            nextNumber: Math.max(nextNumber, ...live.map((o) => o.number + 1)),
          };
        }),

      clearLive: () => set((s) => ({ orders: s.orders.filter((o) => o.source === "history"), mine: [], lastPlacedId: null })),
    }),
    {
      name: "byo-orders",
      version: 1,
      storage: createJSONStorage(() => demoStorage),
      skipHydration: true,
      partialize: (s) => ({ orders: s.orders, nextNumber: s.nextNumber, mine: s.mine, lastPlacedId: s.lastPlacedId }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<OrdersState>;
        const orders = (p.orders ?? []).flatMap((o) => {
          const r = Order.safeParse(o);
          return r.success ? [r.data] : [];
        });
        return { ...current, ...p, orders };
      },
    },
  ),
);
