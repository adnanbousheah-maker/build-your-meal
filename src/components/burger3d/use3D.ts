"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useDemo } from "@/store/demo";
import { isBooted, subscribeBoot } from "./boot";
import { has3D } from "./keys";
import { wantsFlat } from "./support";
import type { Shot, ShotKind } from "./snapshot";
import PRESET_SHOTS from "./preset-shots.json";

const noop = () => () => {};

/**
 * Whether these asset keys should be drawn in 3D: the user hasn't asked for
 * the flat look, every key has a 3D model and the restaurant hasn't replaced
 * any of them with its own photo. null until mounted (static export renders
 * without a browser). Doesn't touch WebGL or three.js.
 */
export function useWant3D(keys: readonly (string | undefined | null)[]): boolean | null {
  const overrides = useDemo((s) => s.assetOverrides);
  const flat = useSyncExternalStore(noop, wantsFlat, () => null);
  const sig = keys.join("|");
  return useMemo(() => {
    if (flat === null) return null;
    const list = sig ? sig.split("|").filter(Boolean) : [];
    return !flat && list.every((k) => has3D(k) && !overrides[k]);
  }, [flat, sig, overrides]);
}

/** True once the page is interactive and WebGL works: time to start 3D. */
export function useBoot3D(): boolean {
  return useSyncExternalStore(subscribeBoot, isBooted, () => false);
}

/**
 * A cached 3D "photo" of some layers (null while it renders). The renderer
 * is loaded lazily after boot and takes one photo per idle frame.
 */
export function useShot(keys: readonly string[], kind: ShotKind, px: number, enabled: boolean): Shot | null {
  const sig = keys.join("|");
  const booted = useBoot3D();
  // Seed preset burgers have pre-rendered photos: no WebGL needed for them.
  const ready = kind === "burger" && px <= 256 ? (PRESET_SHOTS as Record<string, Shot | undefined>)[sig] : undefined;
  const [shot, setShot] = useState<Shot | null>(null);
  useEffect(() => {
    if (!enabled || !booted || ready) return;
    const list = sig ? sig.split("|") : [];
    if (!list.length) return;
    let cancel: (() => void) | undefined;
    let dead = false;
    void import("./snapshot").then((m) => {
      if (dead) return;
      const cached = m.peekShot(m.shotId(list, kind, px));
      if (cached) setShot(cached);
      else cancel = m.requestShot(list, kind, px, setShot);
    });
    return () => {
      dead = true;
      cancel?.();
    };
  }, [sig, kind, px, enabled, booted, ready]);
  return enabled && booted ? (ready ?? shot) : null;
}
