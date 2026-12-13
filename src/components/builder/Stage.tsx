"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { resolveBurgerAsset, type ResolvedLayer } from "@/engine/pack";
import { stackGeometry, type Layer } from "@/engine/stack";
import { usePack } from "@/lib/packs";
import { useMotionOk } from "@/lib/useMotionOk";
import { playPop, playWhoosh } from "@/lib/sound";
import { useDemo } from "@/store/demo";
import { useT } from "@/i18n";
import dynamic from "next/dynamic";
import { useBoot3D, useWant3D } from "@/components/burger3d/use3D";

const Burger3D = dynamic(() => import("@/components/burger3d/Burger3D"), { ssr: false });

interface Props {
  /** Layers bottom → top (stable ids drive the animations). */
  layers: readonly Layer[];
  stage?: string;
  /** Burger width in px at scale 1. */
  width: number;
  /** Height available; tall burgers scale down smoothly to fit. */
  maxHeight: number;
  /** Changing it replays the whole build (new draft, preset, surprise). */
  replayKey?: number | string;
  /** Build the burger layer by layer on first paint (default true). */
  animateFirst?: boolean;
  /** Long-press a layer to remove it. */
  onRemove?: (layer: Layer) => void;
  /** A translucent "next layer" guide (training). */
  ghost?: string | null;
  gapMs?: number;
  className?: string;
}

interface Placed {
  layer: Layer;
  meta: ResolvedLayer;
  bottom: number;
  rest: number;
}

const STAGE_ID = -1;
const GHOST_ID = -2;

function animationFor(category: string): string {
  if (category === "bun_top") return "byo-slam";
  if (category === "sauce") return "byo-melt";
  if (category === "stage") return "";
  return "byo-drop";
}

/**
 * The live burger. Layers are placed by the pack manifest (base/stack_height),
 * moved with transforms only, drop in when added and fly out when removed.
 */
function Stage2D({ layers, stage, width, maxHeight, replayKey, animateFirst = true, onRemove, ghost, gapMs = 170, className = "" }: Props) {
  const pack = usePack();
  const overrides = useDemo((s) => s.assetOverrides);
  const sound = useDemo((s) => s.prefs.sound);
  const motionOk = useMotionOk();
  const { pick, t } = useT();

  const placed = useMemo<Placed[]>(() => {
    if (!pack) return [];
    const all: Layer[] = stage ? [{ id: STAGE_ID, asset: stage }, ...layers] : [...layers];
    if (ghost) all.push({ id: GHOST_ID, asset: ghost });
    const resolved = all
      .map((layer) => ({ layer, meta: resolveBurgerAsset(pack, layer.asset, overrides) }))
      .filter((x): x is { layer: Layer; meta: ResolvedLayer } => x.meta !== null);
    const geo = stackGeometry(resolved.map((r) => r.meta));
    let rest = 0;
    return resolved.map((r, i) => {
      const p = { ...r, bottom: geo.placements[i]!.bottom, rest };
      rest += r.meta.stack_height;
      return p;
    });
  }, [pack, layers, stage, ghost, overrides]);

  const scale = width / (pack?.canvas_width ?? 400);
  const minBottom = Math.min(0, ...placed.map((p) => p.bottom));
  const maxTop = Math.max(0, ...placed.map((p) => p.bottom + p.meta.height));
  const naturalH = (maxTop - minBottom) * scale;
  const fit = naturalH > maxHeight ? maxHeight / naturalH : 1;

  /* ---- entering / leaving bookkeeping (by layer id) ---- */
  const known = useRef<Set<number> | null>(null);
  const lastReplay = useRef(replayKey);
  const [entering, setEntering] = useState<Map<number, number>>(new Map());
  const [leaving, setLeaving] = useState<Placed[]>([]);
  const prevPlaced = useRef<Placed[]>([]);
  const impactRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!pack) return;
    const ids = placed.filter((p) => p.layer.id >= 0).map((p) => p.layer.id);
    const replay = lastReplay.current !== replayKey;
    lastReplay.current = replayKey;
    const prev = known.current;
    known.current = new Set(ids);
    if (!motionOk) {
      prevPlaced.current = placed;
      return;
    }
    const next = new Map<number, number>();
    if ((prev === null && animateFirst) || replay) {
      // First paint / new draft: build the whole burger layer by layer.
      ids.forEach((id, i) => next.set(id, i * gapMs));
    } else if (prev) {
      ids.filter((id) => !prev.has(id)).forEach((id, i) => next.set(id, i * gapMs));
      const gone = prevPlaced.current.filter((p) => p.layer.id >= 0 && !known.current!.has(p.layer.id));
      if (gone.length && !replay) {
        setLeaving((l) => [...l, ...gone]);
        if (sound) playWhoosh();
        setTimeout(() => setLeaving((l) => l.filter((x) => !gone.includes(x))), 560);
      }
    }
    prevPlaced.current = placed;
    if (next.size) {
      setEntering(next);
      const last = Math.max(...next.values());
      // Land: squash the stack + a soft pop, once per landing.
      [...new Set(next.values())].forEach((delay) =>
        setTimeout(() => {
          impactRef.current?.animate(
            [{ transform: "scaleY(1)" }, { transform: "scaleY(.97)" }, { transform: "scaleY(1)" }],
            { duration: 260, easing: "ease-out" },
          );
          if (sound) playPop();
        }, delay + 480),
      );
      const timer = setTimeout(() => setEntering(new Map()), last + 1000);
      return () => clearTimeout(timer);
    }
  }, [placed, replayKey, motionOk, gapMs, pack, sound, animateFirst]);

  /* ---- long-press to remove ---- */
  const press = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const [pressed, setPressed] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const layerAt = (clientY: number): Placed | null => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return null;
    const u = (box.bottom - clientY) / (scale * fit) + minBottom;
    let hit: Placed | null = null;
    for (const p of placed) if (p.layer.id >= 0 && p.rest <= u) hit = p;
    return hit;
  };
  const cancelPress = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
    setPressed(null);
  };
  const onPointerDown = (e: ReactPointerEvent) => {
    if (!onRemove) return;
    const target = layerAt(e.clientY);
    if (!target) return;
    setPressed(target.layer.id);
    const timer = setTimeout(() => {
      press.current = null;
      setPressed(null);
      navigator.vibrate?.(18);
      onRemove(target.layer);
    }, 480);
    press.current = { x: e.clientX, y: e.clientY, timer };
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const p = press.current;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) cancelPress();
  };
  useEffect(() => cancelPress, []);

  const render = (p: Placed, i: number, mode: "live" | "leaving") => {
    const delay = entering.get(p.layer.id);
    const isGhost = p.layer.id === GHOST_ID;
    const anim =
      mode === "leaving" ? "byo-fly-out" : isGhost ? "byo-ghost" : delay !== undefined ? animationFor(p.meta.category) : "";
    return (
      <div
        key={`${mode}-${p.layer.id}`}
        className="absolute bottom-0 start-0"
        style={{
          width,
          height: p.meta.height * scale,
          transform: `translateY(${-(p.bottom - minBottom) * scale}px)`,
          transition: motionOk ? "transform 320ms cubic-bezier(.16,1,.3,1)" : undefined,
          zIndex: mode === "leaving" ? 60 : i + 1,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- pack art (SVG/WebP/data URL) */}
        <img
          src={p.meta.url}
          srcSet={p.meta.srcSet}
          sizes={p.meta.srcSet ? `${Math.round(width)}px` : undefined}
          alt=""
          draggable={false}
          decoding="async"
          className={`size-full select-none ${anim} ${pressed === p.layer.id ? "brightness-110 saturate-150" : ""}`}
          style={{
            animationDelay: delay ? `${delay}ms` : undefined,
            transition: "filter 200ms",
            pointerEvents: "none",
          }}
        />
      </div>
    );
  };

  const label = placed
    .filter((p) => p.layer.id >= 0)
    .map((p) => pick(p.meta.name))
    .join(" · ");

  return (
    <div className={`relative flex items-end justify-center ${className}`} style={{ height: maxHeight }}>
      <div
        ref={boxRef}
        role="img"
        aria-label={label || t("order.emptyStage")}
        className="relative touch-none"
        style={{
          width,
          height: naturalH,
          transform: `scale(${fit})`,
          transformOrigin: "50% 100%",
          transition: motionOk ? "transform 420ms cubic-bezier(.16,1,.3,1)" : undefined,
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={cancelPress}
        onPointerCancel={cancelPress}
        onPointerLeave={cancelPress}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div ref={impactRef} className="absolute inset-0" style={{ transformOrigin: "50% 100%" }}>
          {placed.map((p, i) => render(p, i, "live"))}
          {leaving.map((p, i) => render(p, i, "leaving"))}
        </div>
      </div>
    </div>
  );
}

/**
 * The builder's stage. It always paints the light 2D stack first; once the
 * page is interactive the 3D burger loads behind it and fades in on its first
 * frame, in the same box, so nothing jumps.
 */
export function Stage(props: Props) {
  const { layers, stage, ghost } = props;
  const keys = [stage, ghost, ...layers.map((l) => l.asset)];
  const want3D = useWant3D(keys);
  const booted = useBoot3D(!!want3D);
  const on3D = !!want3D && booted;
  const [ready, setReady] = useState(false);
  // 3D that arrives after the 2D stack was already showing doesn't replay the build.
  const [late] = useState(() => !booted);
  const sound = useDemo((s) => s.prefs.sound);
  const motionOk = useMotionOk();
  const pack = usePack();
  const { pick, t } = useT();
  const show3D = on3D && ready;
  const label =
    layers
      .map((l) => (pack?.burger[l.asset] ? pick(pack.burger[l.asset]!.name) : ""))
      .filter(Boolean)
      .join(" · ") || t("order.emptyStage");
  return (
    // w-full: every child is absolute, so inside a centring flex row the box
    // would otherwise collapse to zero width and the burger would hang off it.
    <div className={`relative w-full ${props.className ?? ""}`} style={{ height: props.maxHeight }}>
      {!show3D && (
        <div className="absolute inset-0">
          <Stage2D {...props} className="size-full" />
        </div>
      )}
      {on3D && (
        <div className="absolute inset-0 transition-opacity duration-300" style={{ opacity: ready ? 1 : 0 }}>
          <Burger3D
            layers={layers}
            stage={stage}
            width={props.width}
            maxHeight={props.maxHeight}
            replayKey={props.replayKey}
            animateFirst={late ? false : props.animateFirst}
            onRemove={props.onRemove}
            ghost={ghost}
            gapMs={props.gapMs ?? 170}
            motion={motionOk}
            sound={sound}
            onLand={sound ? playPop : undefined}
            onLeave={sound ? playWhoosh : undefined}
            onReady={() => setReady(true)}
            label={label}
          />
        </div>
      )}
    </div>
  );
}
