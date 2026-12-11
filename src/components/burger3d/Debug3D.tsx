"use client";

import { useSyncExternalStore } from "react";
import { canUse3D, why3D } from "./studio";

const noop = () => () => {};

/** With ?debug3d in the address: a tiny badge saying whether 3D is on and why. */
export function Debug3D() {
  const text = useSyncExternalStore(
    noop,
    () => (new URLSearchParams(window.location.search).has("debug3d") ? `3D: ${canUse3D() ? "on" : "off"} (${why3D})` : ""),
    () => "",
  );
  if (!text) return null;
  return <div className="fixed bottom-2 start-2 z-[100] rounded bg-black px-2 py-1 font-mono text-xs text-white">{text}</div>;
}
