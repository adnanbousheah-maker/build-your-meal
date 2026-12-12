"use client";

import { useEffect, useSyncExternalStore } from "react";
import { bootNow } from "./boot";
import { canUse3D, why3D } from "./support";
import { usePack } from "@/lib/packs";

const noop = () => () => {};

/**
 * ?debug3d: a tiny badge saying whether 3D is on and why.
 * ?thumbs3d: renders every ingredient and every seed preset burger for
 * scripts/render-3d-thumbs.mjs and leaves the images on window.__thumbs3d
 * (a build-time tool, not for users).
 */
export function Debug3D() {
  const photo = usePack()?.style === "photo";
  const text = useSyncExternalStore(
    noop,
    () => (new URLSearchParams(window.location.search).has("debug3d") ? `3D: ${canUse3D() ? "on" : "off"} (${why3D})` : ""),
    () => "",
  );
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("thumbs3d")) return;
    bootNow();
    const asData = (url: string) =>
      fetch(url)
        .then((r) => r.blob())
        .then((b) => new Promise<string>((res) => {
          const fr = new FileReader();
          fr.onload = () => res(String(fr.result));
          fr.readAsDataURL(b);
        }));
    type Thumb = { url: string; aspect: number; layers?: string[] };
    const take = (snap: typeof import("./snapshot"), keys: string[], kind: "ingredient" | "burger") =>
      new Promise<Thumb | null>((res) => snap.requestShot(keys, kind, 256, (s) => res(s ? { url: s.url, aspect: s.aspect } : null)));
    void Promise.all([import("./snapshot"), import("./keys"), import("@/store/seed")]).then(async ([snap, { KEYS_3D }, { freshSeed }]) => {
      const out: Record<string, Thumb> = {};
      for (const key of KEYS_3D) {
        const t = await take(snap, [key], "ingredient");
        if (t) out[key] = { ...t, url: await asData(t.url) };
      }
      for (const p of freshSeed().presets) {
        const t = await take(snap, [...p.layers], "burger");
        if (t) out[`preset-${p.key}`] = { ...t, url: await asData(t.url), layers: [...p.layers] };
      }
      (window as unknown as { __thumbs3d: Record<string, Thumb> }).__thumbs3d = out;
    });
  }, []);
  if (!text) return null;
  return (
    <div className="fixed bottom-2 start-2 z-[100] rounded bg-black px-2 py-1 font-mono text-xs text-white">
      {photo ? "3D: off (photo pack)" : text}
    </div>
  );
}
