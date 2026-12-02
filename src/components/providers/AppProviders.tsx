"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useDemo } from "@/store/demo";
import { useCart } from "@/store/cart";
import { useOrders } from "@/store/orders";
import { useTraining } from "@/store/training";
import { useCatalog } from "@/lib/catalog";
import { setSyncCatalog, startOrderSync } from "@/lib/sync";
import { ensureHistory } from "@/lib/history";
import { Splash } from "@/components/ui/Splash";
import { ThemeSync } from "./ThemeSync";
import { Toaster } from "@/components/ui/Toaster";
import { ComingSoonSheet } from "@/components/ui/ComingSoonSheet";
import { SettingsSheet } from "@/components/settings/SettingsSheet";
import { TourBar } from "@/components/tour/TourBar";

/**
 * Loads the persisted demo (IndexedDB) before showing any screen, so the
 * restaurant name, colours and language are right from the first frame.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    const done = () => alive && setReady(true);
    // Never block the demo: show the seed if storage is slow or unavailable.
    const fallback = setTimeout(done, 2500);
    Promise.allSettled([useDemo.persist.rehydrate(), useCart.persist.rehydrate(), useOrders.persist.rehydrate(), useTraining.persist.rehydrate()]).finally(() => {
      clearTimeout(fallback);
      startOrderSync();
      done();
      // Offline support + installable app (skipped with ?nosw for debugging).
      if ("serviceWorker" in navigator && !window.location.search.includes("nosw")) {
        void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
      }
    });
    return () => {
      alive = false;
      clearTimeout(fallback);
    };
  }, []);

  if (!ready) return <Splash />;

  return (
    <>
      <ThemeSync />
      <SyncCatalog />
      {children}
      <ComingSoonSheet />
      <SettingsSheet />
      <Toaster />
      <TourBar />
    </>
  );
}

/** Keeps the sync layer's catalog current (used to re-price received orders). */
function SyncCatalog() {
  const cat = useCatalog();
  useEffect(() => setSyncCatalog(cat), [cat]);
  // Demo history for the dashboard, generated once per device when idle.
  useEffect(() => {
    if (!cat) return;
    const run = () => ensureHistory(cat);
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 3000 });
    else setTimeout(run, 1200);
  }, [cat]);
  return null;
}
