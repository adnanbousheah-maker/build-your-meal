/**
 * Order sync between screens. Same device: BroadcastChannel (customer tab →
 * kitchen tab instantly). Every received order is validated and re-priced
 * with this device's menu before it is shown.
 */
import { Order, repriceOrder } from "@/engine/order";
import type { Catalog } from "@/engine/catalog";
import { onLocalOrderChange, useOrders } from "@/store/orders";
import { demoStorage } from "@/store/storage";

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

/**
 * Another tab may have saved orders while this one was in the background
 * (and missed the broadcast): merge whatever is in storage.
 */
async function resyncFromStorage() {
  try {
    const raw = await demoStorage.getItem("byo-orders");
    const parsed = raw ? (JSON.parse(raw) as { state?: { orders?: { id?: string; status?: string }[] } }) : null;
    const mine = new Map(useOrders.getState().orders.map((o) => [o.id, o.status]));
    // Only look at orders this tab doesn't have or has in another status.
    for (const o of parsed?.state?.orders ?? []) if (!o?.id || mine.get(o.id) !== o.status) accept(o);
  } catch {
    /* storage unavailable: broadcasts still work */
  }
}

export function startOrderSync() {
  if (started || typeof window === "undefined") return;
  started = true;
  const resync = () => {
    if (document.visibilityState === "visible") void resyncFromStorage();
  };
  document.addEventListener("visibilitychange", resync);
  window.addEventListener("focus", resync);
  if (typeof BroadcastChannel === "undefined") return;
  const ch = new BroadcastChannel("byo-orders");
  ch.onmessage = (e: MessageEvent<Msg>) => {
    if (e.data?.type === "order") accept(e.data.order);
  };
  onLocalOrderChange((order) => ch.postMessage({ type: "order", order } satisfies Msg));
}
