/**
 * Presenter tour: six steps that walk the owner through the whole idea
 * (build → order → kitchen → training → dashboard → brand). Kept per tab so a
 * reload continues the tour.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export const TOUR_STEPS = [
  { key: "build", route: "/order/" },
  { key: "order", route: "/order/cart/" },
  { key: "kitchen", route: "/kitchen/" },
  { key: "training", route: "/train/" },
  { key: "dashboard", route: "/admin/" },
  { key: "brand", route: "/admin/#brand" },
] as const;
export type TourKey = (typeof TOUR_STEPS)[number]["key"];

interface TourState {
  active: boolean;
  step: number;
  collapsed: boolean;
  start: () => void;
  go: (step: number) => void;
  setCollapsed: (c: boolean) => void;
  stop: () => void;
}

export const useTour = create<TourState>()(
  persist(
    (set) => ({
      active: false,
      step: 0,
      collapsed: false,
      start: () => set({ active: true, step: 0, collapsed: false }),
      go: (step) => set({ step: Math.max(0, Math.min(TOUR_STEPS.length - 1, step)), collapsed: false }),
      setCollapsed: (collapsed) => set({ collapsed }),
      stop: () => set({ active: false, step: 0 }),
    }),
    { name: "byo-tour", storage: createJSONStorage(() => sessionStorage) },
  ),
);
