/**
 * Orders: the contract between the customer, the kitchen and the dashboard.
 * Pure: the same functions build an order on the phone and re-check it on any
 * device that receives it (never trust a client total — always re-price).
 */
import { z } from "zod";
import type { Catalog } from "./catalog";
import { stackBuilder } from "./catalog";
import { priceCart, type CartItem } from "./pricing";
import { burgerHeight, proteinCount, validateBurger, type BurgerState } from "./stack";
import { cleanCustomerText } from "./text";
import { I18nText, Money } from "./types";

export const OrderMode = z.enum(["pickup", "dine_in", "delivery"]);
export type OrderMode = z.infer<typeof OrderMode>;

export const ORDER_FLOW = ["new", "preparing", "ready", "done"] as const;
export const OrderStatus = z.enum([...ORDER_FLOW, "cancelled"]);
export type OrderStatus = z.infer<typeof OrderStatus>;

const LayerZ = z.object({ id: z.number().int(), asset: z.string().max(64) });
const BurgerStateZ = z.object({
  kind: z.literal("stack"),
  builder: z.string().max(32),
  layers: z.array(LayerZ).max(40),
  seq: z.number().int(),
  doneness: z.string().max(32).optional(),
});

export const OrderItem = z.discriminatedUnion("type", [
  z.object({
    id: z.string().max(40),
    type: z.literal("burger"),
    state: BurgerStateZ,
    qty: z.number().int().min(1).max(20),
    combo: z.string().max(40).nullable().optional(),
    name: z.string().max(24).optional(),
  }),
  z.object({
    id: z.string().max(40),
    type: z.literal("side"),
    key: z.string().max(40),
    qty: z.number().int().min(1).max(20),
  }),
]);
export type OrderItem = z.infer<typeof OrderItem>;

export const Order = z.object({
  id: z.string().max(40),
  number: z.number().int().min(1),
  created_at: z.number(),
  status: OrderStatus,
  /** When each status was reached (epoch ms). */
  status_at: z.partialRecord(OrderStatus, z.number()).default({}),
  mode: OrderMode,
  customer: z.string().max(24).default(""),
  items: z.array(OrderItem).min(1).max(30),
  subtotal: Money,
  total: Money,
  /** "history" = generated demo history (dashboard), "demo" = placed live. */
  source: z.enum(["demo", "history"]).default("demo"),
});
export type Order = z.infer<typeof Order>;

export const MAX_ITEM_QTY = 20;

export interface OrderInput {
  id: string;
  number: number;
  now: number;
  mode: OrderMode;
  customer: string;
  items: readonly CartItem[];
}

export type BuildOrderResult =
  | { ok: true; order: Order }
  | { ok: false; error: "empty" | "invalid_burger" | "unknown_item"; itemId?: string };

/** Validate + re-price a cart into an order (the only way an order is made). */
export function buildOrder(cat: Catalog, input: OrderInput): BuildOrderResult {
  const items: OrderItem[] = [];
  const builder = stackBuilder(cat.data);
  for (const it of input.items) {
    const qty = Math.max(1, Math.min(MAX_ITEM_QTY, Math.floor(it.qty)));
    if (it.type === "burger") {
      if (!builder || validateBurger(cat, builder, it.state).length > 0) {
        return { ok: false, error: "invalid_burger", itemId: it.id };
      }
      const combo = it.combo && cat.data.combos.some((c) => c.key === it.combo) ? it.combo : null;
      const name = it.name ? cleanCustomerText(it.name) : "";
      items.push({ id: it.id, type: "burger", state: it.state, qty, combo, ...(name ? { name } : {}) });
    } else if (it.type === "side") {
      if (!cat.data.sides.some((s) => s.key === it.key)) return { ok: false, error: "unknown_item", itemId: it.id };
      items.push({ id: it.id, type: "side", key: it.key, qty });
    } else {
      return { ok: false, error: "unknown_item", itemId: it.id };
    }
  }
  if (items.length === 0) return { ok: false, error: "empty" };
  const totals = priceCart(cat, items);
  return {
    ok: true,
    order: {
      id: input.id,
      number: input.number,
      created_at: input.now,
      status: "new",
      status_at: { new: input.now },
      mode: input.mode,
      customer: cleanCustomerText(input.customer),
      items,
      subtotal: totals.subtotal,
      total: totals.subtotal,
      source: "demo",
    },
  };
}

/** Re-price a received order with this device's menu (the kitchen never trusts the sender's total). */
export function repriceOrder(cat: Catalog, order: Order): Order {
  const subtotal = priceCart(cat, order.items).subtotal;
  return { ...order, subtotal, total: subtotal };
}

export function nextStatus(status: OrderStatus): OrderStatus | null {
  const i = ORDER_FLOW.indexOf(status as (typeof ORDER_FLOW)[number]);
  return i >= 0 && i < ORDER_FLOW.length - 1 ? ORDER_FLOW[i + 1]! : null;
}

export function advanceOrder(order: Order, now: number): Order {
  const next = nextStatus(order.status);
  if (!next) return order;
  return { ...order, status: next, status_at: { ...order.status_at, [next]: now } };
}

/** Rough ready time shown to the customer. */
export function etaMinutes(order: Pick<Order, "items">): number {
  let burgers = 0;
  let sides = 0;
  for (const it of order.items) {
    if (it.type === "burger") burgers += it.qty;
    else sides += it.qty;
  }
  return Math.min(30, 6 + burgers * 3 + Math.ceil(sides / 2));
}

/** The preset a burger exactly matches (for naming "The Classic"), if any. */
export function matchPreset(cat: Catalog, s: BurgerState) {
  const assets = s.layers.map((l) => l.asset);
  return cat.data.presets.find(
    (p) => p.builder === s.builder && p.layers.length === assets.length && p.layers.every((a, i) => a === assets[i]),
  );
}

export interface IngredientLine {
  key: string;
  name: I18nText;
  qty: number;
  category: string;
}

/**
 * What's in a burger, grouped and in stack order (bottom → top, buns once):
 * "Sesame bun · Garlic sauce · Lettuce · Beef patty ×2 · …".
 */
export function ingredientLines(cat: Catalog, s: BurgerState): IngredientLine[] {
  const lines: IngredientLine[] = [];
  const index = new Map<string, IngredientLine>();
  for (const l of s.layers) {
    const ref = cat.byAsset.get(l.asset);
    if (!ref || ref.role === "bun_top") continue;
    const ing = ref.ingredient;
    const hit = index.get(ing.key);
    if (hit) {
      hit.qty += 1;
      continue;
    }
    const line = { key: ing.key, name: ing.name, qty: 1, category: ing.category };
    index.set(ing.key, line);
    lines.push(line);
  }
  return lines;
}

export interface KitchenTicketItem {
  id: string;
  qty: number;
  kind: "burger" | "side";
  title: I18nText;
  /** True when the burger is not one of the presets (built by the customer). */
  custom?: boolean;
  /** Customer's own burger name, if given. */
  customName?: string;
  /** Layers top → bottom, the way the cook reads the build. */
  layers: IngredientLine[];
  doneness?: I18nText;
  combo?: I18nText;
  protein?: number;
}

/** Kitchen view of an order: what to make, in the order to stack it. */
export function kitchenTicket(cat: Catalog, order: Order): KitchenTicketItem[] {
  const builder = stackBuilder(cat.data);
  const doneOpts = builder?.steps.find((st) => st.doneness)?.doneness?.options ?? [];
  return order.items.map((it) => {
    if (it.type === "side") {
      const side = cat.data.sides.find((s) => s.key === it.key);
      return { id: it.id, qty: it.qty, kind: "side", title: side?.name ?? { ar: it.key, en: it.key }, layers: [] };
    }
    const preset = matchPreset(cat, it.state);
    const combo = it.combo ? cat.data.combos.find((c) => c.key === it.combo) : undefined;
    const dn = it.state.doneness ? doneOpts.find((o) => o.key === it.state.doneness) : undefined;
    return {
      id: it.id,
      qty: it.qty,
      kind: "burger",
      title: preset?.name ?? builder?.name ?? { ar: "برغر", en: "Burger" },
      custom: !preset,
      ...(it.name ? { customName: it.name } : {}),
      layers: [...ingredientLines(cat, it.state)].reverse(),
      ...(dn ? { doneness: { ar: dn.ar, en: dn.en } } : {}),
      ...(combo ? { combo: combo.name } : {}),
      protein: proteinCount(cat, it.state),
    };
  });
}

/** Share-card facts: layer count (bun halves count), height. */
export function burgerFacts(cat: Catalog, s: BurgerState) {
  return { layers: s.layers.length, cm: burgerHeight(cat, s).cm };
}
