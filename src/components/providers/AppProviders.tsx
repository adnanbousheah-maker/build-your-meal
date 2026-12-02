"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useDemo } from "@/store/demo";
import { Splash } from "@/components/ui/Splash";
import { ThemeSync } from "./ThemeSync";
import { Toaster } from "@/components/ui/Toaster";
import { ComingSoonSheet } from "@/components/ui/ComingSoonSheet";
import { SettingsSheet } from "@/components/settings/SettingsSheet";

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
    useDemo.persist.rehydrate().finally(() => {
      clearTimeout(fallback);
      done();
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
      {children}
      <ComingSoonSheet />
      <SettingsSheet />
      <Toaster />
    </>
  );
}
