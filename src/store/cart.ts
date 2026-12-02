/**
 * The customer's cart and the burger being built (client state only — no
 * server call while building). Persisted so a reload keeps the order.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartItem } from "@/engine/pricing";
import type { BurgerState } from "@/engine/stack";
import type { OrderMode } from "@/engine/order";
import { MAX_ITEM_QTY } from "@/engine/order";
import { demoStorage } from "./storage";
import { newId } from "@/lib/id";

export type BurgerItem = Extract<CartItem, { type: "burger" }>;
export type SideItem = Extract<CartItem, { type: "side" }>;
export type CustomerItem = BurgerItem | SideItem;

export interface Draft {
  state: BurgerState;
  /** Cart item being edited, or null for a new burger. */
  editingId: string | null;
  name: string;
  combo: string | null;
  /** Where the draft came from (presets/surprise start "ready"). */
  origin: "new" | "preset" | "surprise" | "edit" | "direct";
  /** Bumped each time a draft starts, so the stage replays the build. */
  nonce: number;
}

interface CartState {
  items: CustomerItem[];
  draft: Draft | null;
  customer: string;
  mode: OrderMode;
  startDraft: (state: BurgerState, origin: Draft["origin"], opts?: { editingId?: string; name?: string; combo?: string | null }) => void;
  setDraftState: (state: BurgerState) => void;
  patchDraft: (patch: Partial<Pick<Draft, "name" | "combo">>) => void;
  /** Adds the draft (or replaces the edited item). Returns the item id. */
  commitDraft: () => string | null;
  discardDraft: () => void;
  addSide: (key: string) => void;
  setQty: (id: string, qty: number) => void;
  remove: (id: string) => void;
  setCombo: (id: string, combo: string | null) => void;
  setCustomer: (name: string) => void;
  setMode: (mode: OrderMode) => void;
  clear: () => void;
}

let nonce = 0;

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      draft: null,
      customer: "",
      mode: "pickup",

      startDraft: (state, origin, opts = {}) =>
        set({
          draft: {
            state,
            origin,
            editingId: opts.editingId ?? null,
            name: opts.name ?? "",
            combo: opts.combo ?? null,
            nonce: ++nonce,
          },
        }),
      setDraftState: (state) => set((s) => (s.draft ? { draft: { ...s.draft, state } } : s)),
      patchDraft: (patch) => set((s) => (s.draft ? { draft: { ...s.draft, ...patch } } : s)),

      commitDraft: () => {
        const d = get().draft;
        if (!d) return null;
        const name = d.name.trim();
        if (d.editingId && get().items.some((i) => i.id === d.editingId)) {
          const id = d.editingId;
          set((s) => ({
            draft: null,
            items: s.items.map((i) =>
              i.id === id && i.type === "burger" ? { ...i, state: d.state, combo: d.combo, name: name || undefined } : i,
            ),
          }));
          return id;
        }
        const id = newId();
        const item: BurgerItem = { id, type: "burger", state: d.state, qty: 1, combo: d.combo, ...(name ? { name } : {}) };
        set((s) => ({ draft: null, items: [...s.items, item] }));
        return id;
      },
      discardDraft: () => set({ draft: null }),

      addSide: (key) =>
        set((s) => {
          const hit = s.items.find((i) => i.type === "side" && i.key === key);
          if (hit) return { items: s.items.map((i) => (i === hit ? { ...i, qty: Math.min(MAX_ITEM_QTY, i.qty + 1) } : i)) };
          return { items: [...s.items, { id: newId(), type: "side", key, qty: 1 }] };
        }),
      setQty: (id, qty) =>
        set((s) => ({
          items:
            qty <= 0
              ? s.items.filter((i) => i.id !== id)
              : s.items.map((i) => (i.id === id ? { ...i, qty: Math.min(MAX_ITEM_QTY, Math.floor(qty)) } : i)),
        })),
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      setCombo: (id, combo) =>
        set((s) => ({ items: s.items.map((i) => (i.id === id && i.type === "burger" ? { ...i, combo } : i)) })),
      setCustomer: (customer) => set({ customer }),
      setMode: (mode) => set({ mode }),
      clear: () => set({ items: [], draft: null }),
    }),
    {
      name: "byo-cart",
      version: 1,
      storage: createJSONStorage(() => demoStorage),
      skipHydration: true,
      partialize: (s) => ({ items: s.items, draft: s.draft, customer: s.customer, mode: s.mode }),
    },
  ),
);

export const cartCount = (items: readonly CustomerItem[]) => items.reduce((n, i) => n + i.qty, 0);
