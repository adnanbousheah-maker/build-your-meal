import { create } from "zustand";

/** Things that are "coming soon" until their phase is built. */
export type SoonKey = "customer" | "kitchen" | "training" | "dashboard" | "tour";

/** Modes that are built: their route. The rest open the "coming soon" sheet. */
export const MODE_ROUTES: Partial<Record<SoonKey, string>> = {
  customer: "/order/",
  kitchen: "/kitchen/",
  training: "/train/",
  dashboard: "/admin/",
};

interface Toast {
  id: number;
  text: string;
  tone: "ok" | "bad" | "info";
}

interface UiState {
  /** Last "coming soon" topic (kept while the sheet animates out). */
  soon: SoonKey | null;
  soonOpen: boolean;
  settingsOpen: boolean;
  toasts: Toast[];
  openSoon: (k: SoonKey) => void;
  closeSoon: () => void;
  setSettingsOpen: (open: boolean) => void;
  toast: (text: string, tone?: Toast["tone"]) => void;
  dismissToast: (id: number) => void;
}

let nextId = 1;

/** Transient UI state (never persisted). */
export const useUi = create<UiState>()((set, get) => ({
  soon: null,
  soonOpen: false,
  settingsOpen: false,
  toasts: [],
  openSoon: (soon) => set({ soon, soonOpen: true }),
  closeSoon: () => set({ soonOpen: false }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  toast: (text, tone = "ok") => {
    const id = nextId++;
    set({ toasts: [...get().toasts.slice(-2), { id, text, tone }] });
    setTimeout(() => get().dismissToast(id), 2600);
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));
