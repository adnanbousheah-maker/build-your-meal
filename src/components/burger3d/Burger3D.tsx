"use client";

/**
 * The live 3D burger. Plain three.js driven by a tiny spring "physics" loop:
 * layers drop and bounce, squash what is under them, the top bun closes like
 * a lid and lets out steam, sauces squeeze out, removed layers fly away and
 * the camera pulls back as the burger grows. Drag to spin it.
 *
 * The loop sleeps when nothing moves, so an idle burger costs no battery.
 */
import { useEffect, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import type { Layer } from "@/engine/stack";
import { buildIngredient, disposeObject, setCheapMaterials, type Entry } from "./ingredients";
import { createStudio, setupRenderer } from "./studio";
import { fail3D, isLowPower } from "./support";
import { steamPuff } from "./textures";

export interface Burger3DProps {
  layers: readonly Layer[];
  stage?: string;
  /** Burger (bun) width in CSS px; the camera frames to it. */
  width: number;
  /** Height of the canvas in CSS px. */
  maxHeight: number;
  replayKey?: number | string;
  animateFirst?: boolean;
  onRemove?: (layer: Layer) => void;
  ghost?: string | null;
  gapMs?: number;
  /** Slow turntable once built (heroes). */
  spin?: boolean;
  motion: boolean;
  sound: boolean;
  onLand?: () => void;
  onLeave?: () => void;
  /** Called once the first frame is on screen (shaders compiled). */
  onReady?: () => void;
  label: string;
  className?: string;
}

const STAGE_ID = -1;
const GHOST_ID = -2;
const FOV = 26;
const ELEVATION = THREE.MathUtils.degToRad(17);
const BASE_AZIMUTH = THREE.MathUtils.degToRad(-18);

interface Node {
  id: number;
  key: string;
  layer: Layer | null;
  obj: THREE.Group; // positioned wrapper
  inner: THREE.Group; // the ingredient (rotations/scales)
  thickness: number;
  entry: Entry;
  /** -1 waiting, 0 moving, 1 at rest, 2 leaving */
  phase: -1 | 0 | 1 | 2;
  startAt: number;
  grow: number; // 0..1 how much of its thickness counts
  y: number; vy: number;
  x: number; vx: number;
  tilt: number; vtilt: number;
  sq: number; vsq: number;
  spread: number; vspread: number;
  landed: boolean;
  side: boolean;
  bornAt: number;
}

interface Puff {
  sprite: THREE.Sprite;
  vy: number;
  vx: number;
  age: number;
  life: number;
}

function spring(x: number, v: number, target: number, k: number, c: number, dt: number): [number, number] {
  const a = k * (target - x) - c * v;
  v += a * dt;
  x += v * dt;
  return [x, v];
}

export default function Burger3D(props: Burger3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof createEngine> | null>(null);
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const host = hostRef.current!;
    let e: ReturnType<typeof createEngine>;
    try {
      e = createEngine(canvas, host, latest);
    } catch (err) {
      // No WebGL after all (blocked GPU, too many contexts): back to the 2D art.
      fail3D(err);
      return;
    }
    engine.current = e;
    return () => {
      e.dispose();
      engine.current = null;
    };
  }, []);

  const { layers, stage, ghost, replayKey } = props;
  useEffect(() => {
    engine.current?.sync(layers, stage, ghost ?? null, replayKey);
  }, [layers, stage, ghost, replayKey]);

  useEffect(() => {
    engine.current?.kick();
  }, [props.width, props.maxHeight, props.spin]);

  return (
    <div
      ref={hostRef}
      role="img"
      aria-label={props.label}
      className={`relative touch-none select-none ${props.className ?? ""}`}
      style={{ height: props.maxHeight, width: "100%" }}
      onContextMenu={(ev) => ev.preventDefault()}
    >
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
    </div>
  );
}

function createEngine(canvas: HTMLCanvasElement, host: HTMLDivElement, propsRef: { current: Burger3DProps }) {
  // Phones: standard materials, no reflection bake, 512px shadows, 1.5x pixels.
  const cheap = isLowPower();
  setCheapMaterials(cheap);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  setupRenderer(renderer);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cheap ? 1.5 : 2));
  const { scene } = createStudio(renderer, cheap ? 512 : 1024, cheap);
  // Nothing is drawn until the shaders have compiled (off the main thread
  // where the browser can), so the first drop doesn't stutter.
  let warm = false;
  let warming = false;
  let readySent = false;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 200);
  const stack = new THREE.Group();
  scene.add(stack);

  const nodes: Node[] = [];
  let ghostNode: Node | null = null;
  const puffs: Puff[] = [];
  const puffTex = steamPuff();

  let size = { w: 1, h: 1 };
  let camDist = 60;
  let camLook = 4;
  let camReady = false;
  let azimuth = 0;
  let azVel = 0;
  let raf = 0;
  let running = false;
  let visible = true;
  let last = performance.now();
  let pressed: Node | null = null;
  let lastReplay: unknown = undefined;
  let first = true;

  const now = () => performance.now();

  /* ---------- layout ---------- */
  const resize = () => {
    const r = host.getBoundingClientRect();
    size = { w: Math.max(1, r.width), h: Math.max(1, r.height) };
    renderer.setSize(size.w, size.h, false);
    camera.aspect = size.w / size.h;
    camera.updateProjectionMatrix();
    kick();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const io = new IntersectionObserver(([en]) => {
    visible = !!en?.isIntersecting;
    if (visible) kick();
  });
  io.observe(host);

  /* ---------- nodes ---------- */
  function makeNode(id: number, key: string, layer: Layer | null): Node | null {
    const built = buildIngredient(key, id > 0 ? id % 3 : 0);
    if (!built) return null;
    const obj = new THREE.Group();
    const inner = new THREE.Group();
    inner.add(built.object);
    obj.add(inner);
    obj.userData.nodeId = id;
    return {
      id, key, layer, obj, inner,
      thickness: built.thickness,
      entry: built.entry,
      phase: 1, startAt: 0, grow: 1,
      y: 0, vy: 0, x: 0, vx: 0, tilt: 0, vtilt: 0, sq: 1, vsq: 0, spread: 1, vspread: 0,
      landed: true, side: false, bornAt: now(),
    };
  }

  function removeNode(n: Node) {
    stack.remove(n.obj);
    disposeObject(n.obj);
  }

  function arm(n: Node, delay: number, fromSide: boolean) {
    n.phase = -1;
    n.startAt = now() + delay;
    n.landed = false;
    n.side = fromSide && n.entry !== "squeeze";
    n.grow = 0;
    n.obj.visible = false;
  }

  function sync(layers: readonly Layer[], stageKey: string | undefined, ghostKey: string | null, replayKey: unknown) {
    const p = propsRef.current;
    const replay = !first && replayKey !== lastReplay;
    lastReplay = replayKey;
    const animate = p.motion && (first ? p.animateFirst !== false : true);
    const gap = p.gapMs ?? 170;

    const want: { id: number; key: string; layer: Layer | null }[] = [];
    if (stageKey) want.push({ id: STAGE_ID, key: stageKey, layer: null });
    for (const l of layers) want.push({ id: l.id, key: l.asset, layer: l });

    if (replay) {
      for (const n of nodes.splice(0)) removeNode(n);
    }

    const live = new Map(nodes.filter((n) => n.phase !== 2).map((n) => [n.id, n]));
    // Layers already on the burger (a new layer slides in only under these).
    const settled = new Set(want.filter((w) => live.get(w.id)?.key === w.key).map((w) => w.id));
    const next: Node[] = [];
    let entering = 0;
    const fresh = first || replay;
    want.forEach((w, i) => {
      let n = live.get(w.id);
      if (n && n.key !== w.key) {
        // Same slot, new ingredient (e.g. bun swap): replace it.
        n.phase = 2;
        n.vx = 0;
        n.vy = 0;
        n = undefined;
      }
      if (n) {
        n.layer = w.layer;
        live.delete(w.id);
        next.push(n);
        return;
      }
      const made = makeNode(w.id, w.key, w.layer);
      if (!made) return;
      stack.add(made.obj);
      if (animate && w.id !== STAGE_ID) {
        const hasAbove = !fresh && want.slice(i + 1).some((x) => settled.has(x.id));
        arm(made, (fresh ? i : entering) * gap + (fresh ? 120 : 0), hasAbove);
        entering++;
      } else {
        made.phase = 1;
      }
      next.push(made);
    });

    // Whatever is left in `live` was removed: send it flying.
    const leaving = [...live.values()];
    leaving.forEach((n, k) => {
      if (!p.motion) {
        removeNode(n);
        return;
      }
      n.phase = 2;
      const dir = k % 2 ? -1 : 1;
      n.vx = dir * (16 + Math.random() * 6);
      n.vy = 9 + Math.random() * 3;
      n.vtilt = dir * 6;
      n.bornAt = now();
    });
    if (leaving.length && p.motion) p.onLeave?.();

    const old = nodes.filter((n) => n.phase === 2 && !next.includes(n));
    nodes.length = 0;
    nodes.push(...next, ...old);

    // Ghost: the next layer to add (training).
    if (ghostNode && ghostNode.key !== ghostKey) {
      stack.remove(ghostNode.obj);
      disposeObject(ghostNode.obj);
      ghostNode = null;
    }
    if (ghostKey && !ghostNode) {
      ghostNode = makeNode(GHOST_ID, ghostKey, null);
      if (ghostNode) {
        ghostNode.obj.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.material) return;
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => {
            mat.transparent = true;
            mat.opacity = 0.38;
            mat.depthWrite = false;
          });
          m.castShadow = false;
        });
        stack.add(ghostNode.obj);
      }
    }

    // Settle instantly when nothing animates.
    if (!camReady || !p.motion) layoutInstant();
    first = false;
    if (!warm && !warming) warmUp();
    kick();
  }

  function warmUp() {
    warming = true;
    // Compile every layer, including ones still waiting to drop in.
    const hidden: THREE.Object3D[] = [];
    stack.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    const done = () => {
      warm = true;
      kick();
    };
    renderer
      .compileAsync(scene, camera)
      .catch(() => undefined)
      .then(done);
    hidden.forEach((o) => (o.visible = false));
  }

  function stackTargets(): { targets: Map<Node, number>; height: number } {
    const targets = new Map<Node, number>();
    let y = 0;
    for (const n of nodes) {
      if (n.phase === 2) continue;
      targets.set(n, y);
      y += n.thickness * n.grow * n.sq;
    }
    return { targets, height: y };
  }

  function layoutInstant() {
    for (const n of nodes) {
      if (n.phase === -1) continue;
      n.grow = 1;
    }
    const { targets, height } = stackTargets();
    for (const n of nodes) {
      const t = targets.get(n);
      if (t === undefined || n.phase === -1) continue;
      n.y = t;
      n.vy = 0;
      n.phase = n.phase === 2 ? 2 : 1;
      n.landed = true;
      n.obj.visible = true;
      apply(n);
    }
    frameCamera(height, true);
  }

  function apply(n: Node) {
    n.obj.position.set(n.x, n.y, 0);
    n.inner.rotation.x = n.tilt * (n.entry === "lid" ? 1 : 0.4);
    n.inner.rotation.z = n.entry === "lid" ? 0 : n.tilt * 0.3;
    n.inner.scale.set(n.spread, n.sq * (n.entry === "squeeze" ? Math.max(0.4, n.spread) : 1), n.spread);
  }

  /* ---------- camera ---------- */
  function frameCamera(height: number, instant: boolean) {
    const p = propsRef.current;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const bunCm = 11.6;
    const dWidth = (bunCm * size.h) / (2 * tanHalf * Math.max(40, p.width));
    const hasStage = nodes.some((n) => n.id === STAGE_ID);
    const dFitW = ((hasStage ? 17.5 : 14) * size.h) / (2 * tanHalf * size.w);
    const dHeight = ((height + 5.5) * 1.08) / (2 * tanHalf) / Math.cos(ELEVATION * 0.6);
    const wantDist = Math.max(dWidth, dFitW, dHeight, 18);
    const wantLook = Math.max(2.2, height * 0.5 + 0.3);
    if (instant || !camReady) {
      camDist = wantDist;
      camLook = wantLook;
      camReady = true;
    } else {
      camDist += (wantDist - camDist) * 0.08;
      camLook += (wantLook - camLook) * 0.08;
    }
    const az = BASE_AZIMUTH + azimuth;
    camera.position.set(
      Math.sin(az) * Math.cos(ELEVATION) * camDist,
      camLook + Math.sin(ELEVATION) * camDist,
      Math.cos(az) * Math.cos(ELEVATION) * camDist,
    );
    camera.lookAt(0, camLook, 0);
    return Math.abs(wantDist - camDist) > 0.02 || Math.abs(wantLook - camLook) > 0.01;
  }

  /* ---------- effects ---------- */
  function steam(top: number) {
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 }));
      const a = Math.random() * Math.PI * 2;
      s.position.set(Math.cos(a) * (1 + Math.random() * 3), top - 0.4, Math.sin(a) * (1 + Math.random() * 3));
      s.scale.setScalar(1.2 + Math.random());
      scene.add(s);
      puffs.push({ sprite: s, vy: 2.2 + Math.random() * 1.6, vx: (Math.random() - 0.5) * 0.8, age: -i * 0.05, life: 1.7 + Math.random() * 0.6 });
    }
  }

  function land(n: Node, index: number) {
    const p = propsRef.current;
    n.landed = true;
    // Squash what's underneath: strongest right below.
    let k = 0;
    for (let i = index - 1; i >= 0; i--) {
      const below = nodes[i];
      if (!below || below.phase === 2 || below.id === STAGE_ID) continue;
      below.vsq -= (n.entry === "lid" ? 2.2 : 1.6) / (1 + k * 0.7);
      k++;
    }
    n.vsq -= 1.2;
    if (n.entry === "lid") {
      const { height } = stackTargets();
      steam(height);
    }
    p.onLand?.();
  }

  /* ---------- loop ---------- */
  function step() {
    raf = 0;
    if (!visible) {
      running = false;
      return;
    }
    const t = now();
    const dt = Math.min(0.033, (t - last) / 1000);
    last = t;
    const p = propsRef.current;
    let busy = false;

    // Start waiting layers.
    for (const n of nodes) {
      if (n.phase === -1 && t >= n.startAt) {
        n.phase = 0;
        n.obj.visible = true;
        n.grow = n.entry === "squeeze" ? 0 : 1;
        const { targets } = stackTargets();
        const target = targets.get(n) ?? 0;
        if (n.side) {
          n.x = -18;
          n.vx = 0;
          n.y = target + 1.5;
          n.tilt = -0.25;
        } else if (n.entry === "lid") {
          n.y = target + 7.5;
          n.tilt = 0.55;
        } else if (n.entry === "squeeze") {
          n.y = target + 0.6;
          n.spread = 0.08;
          n.vspread = 0;
        } else {
          n.y = target + 9 + Math.random() * 2;
          n.tilt = (Math.random() - 0.5) * 0.5;
        }
        n.vy = 0;
      }
      if (n.phase === -1) busy = true;
    }

    // Squeeze layers grow their share of the height.
    for (const n of nodes) {
      if (n.phase === 0 && n.entry === "squeeze") n.grow = Math.min(1, n.grow + dt * 3);
    }

    const { targets, height } = stackTargets();
    nodes.forEach((n, index) => {
      if (n.phase === -1) return;
      if (n.phase === 2) {
        n.vy -= 42 * dt;
        n.y += n.vy * dt;
        n.x += n.vx * dt;
        n.tilt += n.vtilt * dt;
        apply(n);
        busy = true;
        return;
      }
      const target = targets.get(n) ?? 0;
      const fall = !n.landed && !n.side && n.entry !== "squeeze";
      if (fall) {
        // Gravity until it touches, then the spring takes over.
        n.vy -= 70 * dt;
        n.y += n.vy * dt;
        if (n.y <= target) {
          n.y = target;
          n.vy = n.vy * -0.12;
          land(n, index);
        }
      } else {
        [n.y, n.vy] = spring(n.y, n.vy, target, 260, 22, dt);
      }
      if (n.side) {
        [n.x, n.vx] = spring(n.x, n.vx, 0, 120, 17, dt);
        if (!n.landed && Math.abs(n.x) < 0.4) land(n, index);
      }
      if (n.entry === "squeeze") {
        [n.spread, n.vspread] = spring(n.spread, n.vspread, 1, 110, 11, dt);
        if (!n.landed && n.spread > 0.9) land(n, index);
      }
      [n.tilt, n.vtilt] = spring(n.tilt, n.vtilt, 0, 140, 12, dt);
      [n.sq, n.vsq] = spring(n.sq, n.vsq, 1, 320, 13, dt);
      n.sq = Math.max(0.82, Math.min(1.12, n.sq));
      apply(n);
      const moving =
        Math.abs(n.y - target) > 0.004 || Math.abs(n.vy) > 0.01 || Math.abs(n.x) > 0.004 || Math.abs(n.tilt) > 0.002 ||
        Math.abs(n.sq - 1) > 0.002 || Math.abs(n.spread - 1) > 0.002 || !n.landed;
      n.phase = moving ? 0 : 1;
      if (moving) busy = true;
    });

    // Retire layers that flew away.
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i]!;
      if (n.phase === 2 && (n.y < -30 || t - n.bornAt > 1400)) {
        removeNode(n);
        nodes.splice(i, 1);
      }
    }

    // Ghost floats above the stack.
    if (ghostNode) {
      ghostNode.obj.position.set(0, height + 2.2 + Math.sin(t / 380) * 0.5, 0);
      busy = true;
    }

    // Steam.
    for (let i = puffs.length - 1; i >= 0; i--) {
      const pf = puffs[i]!;
      pf.age += dt;
      if (pf.age < 0) {
        busy = true;
        continue;
      }
      const k = pf.age / pf.life;
      pf.sprite.position.y += pf.vy * dt;
      pf.sprite.position.x += pf.vx * dt;
      pf.sprite.scale.setScalar(1.2 + k * 3.2);
      (pf.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(Math.min(1, k) * Math.PI) * 0.55;
      if (k >= 1) {
        scene.remove(pf.sprite);
        pf.sprite.material.dispose();
        puffs.splice(i, 1);
      } else busy = true;
    }

    // Drag inertia + optional turntable.
    if (!dragging) {
      if (Math.abs(azVel) > 0.0005) {
        azimuth += azVel * dt;
        azVel *= Math.pow(0.04, dt);
        busy = true;
      } else if (p.spin && p.motion) {
        azimuth += dt * 0.35;
        busy = true;
      } else if (!p.spin && Math.abs(azimuth) > 0.002) {
        // Ease back to the hero angle.
        const wrapped = Math.atan2(Math.sin(azimuth), Math.cos(azimuth));
        azimuth = wrapped + (0 - wrapped) * Math.min(1, dt * 1.6);
        busy = true;
      }
    } else busy = true;

    if (frameCamera(height, !p.motion)) busy = true;
    renderer.render(scene, camera);
    if (!readySent) {
      readySent = true;
      requestAnimationFrame(() => propsRef.current.onReady?.());
    }

    if (busy) raf = requestAnimationFrame(step);
    else running = false;
  }

  function kick() {
    if (running || !visible || !warm) return;
    running = true;
    last = now();
    raf = requestAnimationFrame(step);
  }

  /* ---------- pointer: spin + long-press remove ---------- */
  let dragging = false;
  let down: { x: number; y: number; t: number; lastX: number; timer: ReturnType<typeof setTimeout> | null } | null = null;
  const ray = new THREE.Raycaster();

  function nodeAt(ev: PointerEvent): Node | null {
    const r = canvas.getBoundingClientRect();
    const v = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v, camera);
    const hits = ray.intersectObject(stack, true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o && o.userData.nodeId === undefined) o = o.parent;
      const id = o?.userData.nodeId as number | undefined;
      const n = nodes.find((x) => x.id === id && x.phase !== 2);
      if (n && n.layer) return n;
    }
    return null;
  }

  function highlight(n: Node | null) {
    if (pressed) pressed.inner.position.y = 0;
    pressed = n;
    if (n) n.inner.position.y = 0.35;
    kick();
  }

  const onDown = (ev: PointerEvent) => {
    canvas.setPointerCapture(ev.pointerId);
    down = { x: ev.clientX, y: ev.clientY, t: now(), lastX: ev.clientX, timer: null };
    const p = propsRef.current;
    if (p.onRemove) {
      const n = nodeAt(ev);
      if (n) {
        highlight(n);
        down.timer = setTimeout(() => {
          const layer = n.layer;
          highlight(null);
          down = null;
          if (layer) {
            navigator.vibrate?.(18);
            propsRef.current.onRemove?.(layer);
          }
        }, 480);
      }
    }
  };
  const onMove = (ev: PointerEvent) => {
    if (!down) return;
    const dx = ev.clientX - down.x;
    if (!dragging && Math.hypot(dx, ev.clientY - down.y) > 8) {
      dragging = true;
      if (down.timer) clearTimeout(down.timer);
      down.timer = null;
      highlight(null);
    }
    if (dragging) {
      const step = (ev.clientX - down.lastX) / Math.max(120, size.w) * Math.PI * 1.4;
      azimuth -= step;
      azVel = -step * 60;
      down.lastX = ev.clientX;
      kick();
    }
  };
  const onUp = () => {
    if (down?.timer) clearTimeout(down.timer);
    down = null;
    dragging = false;
    highlight(null);
    kick();
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  const onLost = (ev: Event) => ev.preventDefault();
  canvas.addEventListener("webglcontextlost", onLost);

  resize();

  return {
    sync,
    kick,
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("webglcontextlost", onLost);
      for (const n of nodes) removeNode(n);
      if (ghostNode) disposeObject(ghostNode.obj);
      for (const pf of puffs) pf.sprite.material.dispose();
      renderer.dispose();
    },
  };
}
