"use client";

import { useCallback, useEffect, useState } from "react";
import { useDemo } from "@/store/demo";
import { useTraining } from "@/store/training";
import { useCatalog } from "@/lib/catalog";
import type { LevelKey } from "@/engine/training/progress";
import { StaffPicker } from "./StaffPicker";
import { TrainHome } from "./TrainHome";
import { PlayScreen } from "./PlayScreen";
import { RushScreen } from "./RushScreen";
import { ResultScreen, type TrainResult } from "./ResultScreen";

export type TrainView =
  | { v: "home" }
  | { v: "play"; recipe: string; level: Exclude<LevelKey, "rush"> }
  | { v: "rush"; seed: number }
  | { v: "result"; result: TrainResult };

/** Staff training (dark "staff mode"): pick a profile, then learn → practice → rush. */
export function TrainApp() {
  const cat = useCatalog();
  const staffKey = useTraining((s) => s.staff);
  const staffList = useDemo((s) => s.data.staff);
  const staff = staffList.find((s) => s.key === staffKey) ?? null;
  const [view, setView] = useState<TrainView>({ v: "home" });

  // Screens inside training are history entries, so the phone's back gesture works.
  const go = useCallback((next: TrainView) => {
    if (next.v === "home") {
      setView(next);
      return;
    }
    window.history.pushState({ train: next.v }, "");
    setView(next);
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    const onPop = () => setView({ v: "home" });
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  if (!cat) return <div className="min-h-dvh bg-night" />;
  if (!staff) return <StaffPicker />;

  return (
    <div className="min-h-dvh bg-night text-night-text">
      {view.v === "home" && <TrainHome cat={cat} staff={staff} go={go} />}
      {view.v === "play" && <PlayScreen key={`${view.recipe}-${view.level}`} cat={cat} staff={staff} recipeKey={view.recipe} level={view.level} go={go} />}
      {view.v === "rush" && <RushScreen key={view.seed} cat={cat} staff={staff} seed={view.seed} go={go} />}
      {view.v === "result" && <ResultScreen cat={cat} result={view.result} go={go} />}
    </div>
  );
}
