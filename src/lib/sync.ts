/**
 * Order sync between screens. Same device: BroadcastChannel (customer tab →
 * kitchen tab instantly). Every received order is validated and re-priced
 * with this device's menu before it is shown.
 */
import { Order, repriceOrder } from "@/engine/order";
import type { Catalog } from "@/engine/catalog";
import { onLocalOrderChange, useOrders } from "@/store/orders";

type Msg = { type: "order"; order: unknown };

let started = false;
let catalogRef: Catalog | null = null;

/** Latest catalog (for re-pricing received orders). */
export function setSyncCatalog(cat: Catalog | null) {
  catalogRef = cat;
}

function accept(raw: unknown) {
  const r = Order.safeParse(raw);
  if (!r.success) return;
  const order = catalogRef ? repriceOrder(catalogRef, r.data) : r.data;
  useOrders.getState().receive(order);
}

export function startOrderSync() {
  if (started || typeof window === "undefined") return;
  started = true;
  if (typeof BroadcastChannel === "undefined") return;
  const ch = new BroadcastChannel("byo-orders");
  ch.onmessage = (e: MessageEvent<Msg>) => {
    if (e.data?.type === "order") accept(e.data.order);
  };
  onLocalOrderChange((order) => ch.postMessage({ type: "order", order } satisfies Msg));
}
