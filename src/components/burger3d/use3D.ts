"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useDemo } from "@/store/demo";
import { hasIngredient } from "./ingredients";
import { canUse3D } from "./studio";
import { peekShot, requestShot, shotId, type Shot, type ShotKind } from "./snapshot";

const noop = () => () => {};

/**
 * Whether these asset keys can be drawn in 3D: WebGL works, every key has a
 * 3D model and the restaurant hasn't replaced any of them with its own photo.
 * null until mounted (static export renders without a browser).
 */
export function useCan3D(keys: readonly (string | undefined | null)[]): boolean | null {
  const overrides = useDemo((s) => s.assetOverrides);
  const webgl = useSyncExternalStore(noop, canUse3D, () => null);
  const sig = keys.join("|");
  return useMemo(() => {
    if (webgl === null) return null;
    const list = sig ? sig.split("|").filter(Boolean) : [];
    return webgl && list.every((k) => hasIngredient(k) && !overrides[k]);
  }, [webgl, sig, overrides]);
}

/** A cached 3D "photo" of some layers (null while it renders). */
export function useShot(keys: readonly string[], kind: ShotKind, px: number, enabled: boolean): Shot | null {
  const sig = keys.join("|");
  const [shot, setShot] = useState<Shot | null>(() => (enabled ? peekShot(shotId(keys, kind, px)) : null));
  useEffect(() => {
    if (!enabled) return;
    const list = sig ? sig.split("|") : [];
    if (!list.length) return;
    return requestShot(list, kind, px, setShot);
  }, [sig, kind, px, enabled]);
  return shot;
}
