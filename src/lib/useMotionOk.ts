"use client";

import { useSyncExternalStore } from "react";
import { useDemo } from "@/store/demo";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(cb: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** False when the user prefers reduced motion or turned on fast mode. */
export function useMotionOk(): boolean {
  const reduced = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
  const fast = useDemo((s) => s.prefs.fastMode);
  return !reduced && !fast;
}
