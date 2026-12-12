"use client";

import { useEffect, useMemo, useState } from "react";
import { resolveBurgerAsset, type ResolvedLayer } from "@/engine/pack";
import { stackGeometry } from "@/engine/stack";
import { usePack } from "@/lib/packs";
import { composedShot } from "@/lib/photoShots";
import { useMotionOk } from "@/lib/useMotionOk";
import { useDemo } from "@/store/demo";
import { useT } from "@/i18n";
import dynamic from "next/dynamic";
import { useBoot3D, useShot, useWant3D } from "@/components/burger3d/use3D";
import type { Layer } from "@/engine/stack";

const Burger3D = dynamic(() => import("@/components/burger3d/Burger3D"), { ssr: false });

interface Props {
  /** Asset keys, bottom to top. */
  layers: readonly string[];
  /** Optional stage under the burger (e.g. the serving board). */
  stage?: string;
  /** Rendered width in px; layer art is scaled from the pack's canvas width. */
  width: number;
  /** Drop the layers in one by one on mount. */
  build?: boolean;
  /** Gentle idle breathing once built. */
  breathe?: boolean;
  gapMs?: number;
  className?: string;
  /** Shrink (keeping proportions) so the whole burger fits this height. */
  maxHeight?: number;
}

function animationFor(layer: ResolvedLayer): string {
  if (layer.category === "bun_top") return "byo-slam";
  if (layer.category === "sauce") return "byo-melt";
  if (layer.category === "stage" || layer.category === "bun_bottom") return "";
  return "byo-drop";
}

/**
 * Draws a burger purely from the pack manifest (geometry + files), so a new
 * image pack or an uploaded photo changes the look without code changes.
 */
function BurgerStack2D({ layers, stage, width: wanted, build = false, breathe = false, gapMs = 300, className = "", maxHeight }: Props) {
  const pack = usePack();
  const { pick } = useT();
  const overrides = useDemo((s) => s.assetOverrides);
  const motionOk = useMotionOk();

  const resolved = useMemo(() => {
    if (!pack) return [];
    const keys = stage ? [stage, ...layers] : [...layers];
    return keys.map((k) => resolveBurgerAsset(pack, k, overrides)).filter((l): l is ResolvedLayer => l !== null);
  }, [pack, layers, stage, overrides]);

  const geo = useMemo(() => stackGeometry(resolved), [resolved]);
  const unitsH = geo.maxTop - geo.minBottom;
  const canvasW = pack?.canvas_width ?? 400;
  const width = maxHeight && unitsH * (wanted / canvasW) > maxHeight ? (maxHeight / unitsH) * canvasW : wanted;
  const scale = width / canvasW;
  const totalH = unitsH * scale;

  const animate = build && motionOk;
  const [shown, setShown] = useState(animate ? 0 : resolved.length);

  useEffect(() => {
    if (!animate) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    // Decode every image first so each layer lands fully drawn.
    Promise.all(
      resolved.map((l) => {
        const img = new Image();
        // Same candidate as the <img> below, so nothing downloads twice.
        if (l.srcSet) {
          img.sizes = `${Math.round(width)}px`;
          img.srcset = l.srcSet;
        }
        img.src = l.url;
        return img.decode().catch(() => undefined);
      }),
    ).then(() => {
      let i = 0;
      const tick = () => {
        if (!alive) return;
        i += 1;
        setShown(i);
        if (i < resolved.length) timer = setTimeout(tick, i === 1 ? 120 : gapMs);
      };
      tick();
    });
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [animate, resolved, gapMs, width]);

  const count = animate ? shown : resolved.length;
  const done = count >= resolved.length;
  // A still seed preset: one pre-composed photo instead of every layer.
  const composed = animate ? null : composedShot(pack, resolved.map((l) => l.key), overrides);

  return (
    <div
      className={`relative ${className}`}
      style={{ width, height: totalH }}
      role="img"
      aria-label={resolved.map((l) => pick(l.name)).join(" · ")}
    >
      <div className={`absolute inset-0 ${breathe && done && motionOk ? "byo-breathe" : ""}`}>
        {composed && (
          // eslint-disable-next-line @next/next/no-img-element -- pre-composed pack photo
          <img
            src={composed.src}
            srcSet={composed.srcSet}
            sizes={`${Math.round(width)}px`}
            alt=""
            draggable={false}
            decoding="async"
            className="size-full"
          />
        )}
        {!composed && resolved.slice(0, count).map((l, i) => {
          const p = geo.placements[i];
          return (
            // eslint-disable-next-line @next/next/no-img-element -- pack art (SVG/PNG/WebP or data URL)
            <img
              key={`${l.key}-${i}`}
              src={l.url}
              srcSet={l.srcSet}
              sizes={l.srcSet ? `${Math.round(width)}px` : undefined}
              alt=""
              draggable={false}
              decoding="async"
              className={animate ? animationFor(l) : ""}
              style={{
                position: "absolute",
                insetInlineStart: 0,
                bottom: (p.bottom - geo.minBottom) * scale,
                width,
                height: p.height * scale,
                zIndex: i + 1,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

/**
 * A burger picture. Paints the 2D pack art first; after the page is
 * interactive, heroes (build) become live spinning 3D scenes and thumbnails
 * become cached 3D renders, each swapped in place without moving the layout.
 */
export function BurgerStack(props: Props) {
  const { layers, stage, width, build = false, breathe = false, gapMs = 300, className = "", maxHeight } = props;
  const keys = useMemo(() => (stage ? [stage, ...layers] : [...layers]), [stage, layers]);
  const want3D = useWant3D(keys);
  const booted = useBoot3D(!!want3D);
  const on3D = !!want3D && booted;
  const liveSize = build && width >= 140;
  const live = on3D && liveSize;
  const [ready, setReady] = useState(false);
  const px = Math.min(768, Math.round(width * Math.min(2, typeof window === "undefined" ? 2 : window.devicePixelRatio || 1)));
  const shot = useShot(keys, "burger", px, on3D && !liveSize);
  const motionOk = useMotionOk();
  const sound = useDemo((s) => s.prefs.sound);
  const { pick } = useT();
  const pack = usePack();
  const label = layers.map((k) => (pack?.burger[k] ? pick(pack.burger[k]!.name) : "")).filter(Boolean).join(" · ");
  const asLayers = useMemo<Layer[]>(() => layers.map((asset, i) => ({ id: i + 1, asset })), [layers]);

  // Never going to be 3D: the plain 2D picture, sized as it always was.
  if (want3D === false) return <BurgerStack2D {...props} />;

  if (liveSize) {
    const h = Math.min(maxHeight ?? width * 1.4, width * 1.25);
    return (
      <div className={`relative ${className}`} style={{ width, height: h }}>
        {!(live && ready) && (
          <div className="absolute inset-0 flex items-end justify-center">
            <BurgerStack2D {...props} className="" maxHeight={h} />
          </div>
        )}
        {live && (
          <div className="absolute inset-0 transition-opacity duration-300" style={{ opacity: ready ? 1 : 0 }}>
            <Burger3D
              layers={asLayers}
              stage={stage}
              width={width * 0.82}
              maxHeight={h}
              gapMs={gapMs}
              animateFirst={false}
              spin={breathe}
              motion={motionOk}
              sound={sound}
              onReady={() => setReady(true)}
              label={label}
            />
          </div>
        )}
      </div>
    );
  }

  const aspect = 0.9;
  let w = width;
  if (maxHeight && w * aspect > maxHeight) w = maxHeight / aspect;
  return (
    <div className={`relative ${className}`} style={{ width: w, height: w * aspect }} role="img" aria-label={label}>
      {shot ? (
        // eslint-disable-next-line @next/next/no-img-element -- a 3D render as a data URL
        <img src={shot.url} alt="" draggable={false} className="byo-fade-in size-full select-none object-contain" />
      ) : (
        <div className="absolute inset-0 flex items-end justify-center" aria-hidden="true">
          <BurgerStack2D {...props} className="" width={w * 0.86} maxHeight={w * aspect} />
        </div>
      )}
    </div>
  );
}
