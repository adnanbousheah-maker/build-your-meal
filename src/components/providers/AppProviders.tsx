"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useDemo } from "@/store/demo";
import { useCart } from "@/store/cart";
import { useOrders } from "@/store/orders";
import { useTraining } from "@/store/training";
import { useCatalog } from "@/lib/catalog";
import { setSyncCatalog, startOrderSync } from "@/lib/sync";
import { Splash } from "@/components/ui/Splash";
import { ThemeSync } from "./ThemeSync";
import { Toaster } from "@/components/ui/Toaster";
import { BuilderShell } from "@/components/order/Shells";

// Not needed for the first paint: loaded after the screen is up.
const ComingSoonSheet = dynamic(() => import("@/components/ui/ComingSoonSheet").then((m) => m.ComingSoonSheet), { ssr: false });
const SettingsSheet = dynamic(() => import("@/components/settings/SettingsSheet").then((m) => m.SettingsSheet), { ssr: false });
const TourBar = dynamic(() => import("@/components/tour/TourBar").then((m) => m.TourBar), { ssr: false });

/**
 * Loads the persisted demo (IndexedDB) before showing any screen, so the
 * restaurant name, colours and language are right from the first frame.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const pathname = usePathname();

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

  // The builder gets a static first frame with the burger already drawn.
  if (!ready) return pathname?.startsWith("/order/build") ? <BuilderShell /> : <Splash />;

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
  return null;
}
