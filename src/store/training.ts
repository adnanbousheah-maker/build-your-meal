/**
 * Training attempts on this device (no login: pick a staff profile).
 * The dashboard reads the same attempts for the staff readiness table.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { Attempt } from "@/engine/training/progress";
import { demoStorage } from "./storage";

const MAX_ATTEMPTS = 4000;

interface TrainingState {
  attempts: Attempt[];
  staff: string | null;
  setStaff: (key: string | null) => void;
  add: (list: Attempt[]) => void;
  setHistory: (list: Attempt[]) => void;
  clearLive: () => void;
}

export const useTraining = create<TrainingState>()(
  persist(
    (set) => ({
      attempts: [],
      staff: null,
      setStaff: (staff) => set({ staff }),
      add: (list) => set((s) => ({ attempts: [...s.attempts, ...list].slice(-MAX_ATTEMPTS) })),
      setHistory: (list) =>
        set((s) => ({ attempts: [...list, ...s.attempts.filter((a) => a.source !== "history")].slice(-MAX_ATTEMPTS) })),
      clearLive: () => set((s) => ({ attempts: s.attempts.filter((a) => a.source === "history") })),
    }),
    {
      name: "byo-training",
      version: 1,
      storage: createJSONStorage(() => demoStorage),
      skipHydration: true,
      partialize: (s) => ({ attempts: s.attempts, staff: s.staff }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<TrainingState>;
        const attempts = (p.attempts ?? []).flatMap((a) => {
          const r = Attempt.safeParse(a);
          return r.success ? [r.data] : [];
        });
        return { ...current, staff: p.staff ?? null, attempts };
      },
    },
  ),
);
