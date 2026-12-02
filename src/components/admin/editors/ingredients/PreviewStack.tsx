"use client";

import { resolveBurgerAsset, type AssetOverrides, type PackManifest, type ResolvedLayer } from "@/engine/pack";
import { stackGeometry } from "@/engine/stack";

/**
 * A small static stack drawn with draft (unsaved) overrides, so the owner
 * sees a new photo sitting on real layers before saving it.
 */
export function PreviewStack({
  pack,
  keys,
  overrides,
  width,
  highlight,
}: {
  pack: PackManifest;
  keys: readonly string[];
  overrides: AssetOverrides;
  width: number;
  highlight?: string;
}) {
  const layers = keys.map((k) => resolveBurgerAsset(pack, k, overrides)).filter((l): l is ResolvedLayer => l !== null);
  const geo = stackGeometry(layers);
  const s = width / pack.canvas_width;
  const h = (geo.maxTop - geo.minBottom) * s;
  return (
    <div className="relative" style={{ width, height: h }} aria-hidden="true">
      {layers.map((l, i) => {
        const p = geo.placements[i]!;
        return (
          // eslint-disable-next-line @next/next/no-img-element -- pack art or a data URL
          <img
            key={`${l.key}-${i}`}
            src={l.url}
            alt=""
            draggable={false}
            className={`absolute start-0 ${highlight === l.key ? "drop-shadow-[0_0_6px_rgb(194_65_12/0.55)]" : ""}`}
            style={{ width, height: l.height * s, bottom: (p.bottom - geo.minBottom) * s, zIndex: i + 1 }}
          />
        );
      })}
    </div>
  );
}
