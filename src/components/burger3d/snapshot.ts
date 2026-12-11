/**
 * One shared off-screen renderer that "photographs" ingredients and whole
 * burgers into images. Thumbnails across the app stay crisp 3D renders while
 * the page holds a single WebGL context for all of them.
 */
import * as THREE from "three";
import { buildIngredient, disposeObject } from "./ingredients";
import { createStudio, setupRenderer, type Studio } from "./studio";

export interface Shot {
  url: string;
  /** height / width of the image */
  aspect: number;
}

export type ShotKind = "ingredient" | "burger";

let renderer: THREE.WebGLRenderer | null = null;
let studio: Studio | null = null;
const cache = new Map<string, Shot>();
const waiting = new Map<string, ((s: Shot | null) => void)[]>();
const queue: { id: string; keys: string[]; kind: ShotKind; px: number }[] = [];
let scheduled = false;

function getRenderer(): THREE.WebGLRenderer | null {
  if (renderer) return renderer;
  try {
    const canvas = document.createElement("canvas");
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    setupRenderer(renderer);
    canvas.addEventListener("webglcontextlost", () => {
      renderer = null;
      studio = null;
    });
  } catch {
    renderer = null;
  }
  return renderer;
}

function render(keys: string[], kind: ShotKind, px: number): Shot | null {
  const r = getRenderer();
  if (!r) return null;
  studio ??= createStudio(r, 1024);
  const { scene, ground } = studio;
  const group = new THREE.Group();
  let y = 0;
  for (const k of keys) {
    const b = buildIngredient(k);
    if (!b) continue;
    b.object.position.y = y;
    group.add(b.object);
    y += b.thickness;
  }
  scene.add(group);
  ground.children[0]!.scale.setScalar(kind === "ingredient" ? 0.8 : 1);

  const elev = THREE.MathUtils.degToRad(kind === "ingredient" ? 38 : 16);
  const az = THREE.MathUtils.degToRad(-18);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(elev), Math.sin(elev), Math.cos(az) * Math.cos(elev));
  const box = new THREE.Box3().setFromObject(group);
  const center = box.getCenter(new THREE.Vector3());
  cam.position.copy(center).addScaledVector(dir, 60);
  cam.lookAt(center);
  cam.updateMatrixWorld();

  // Fit the projected bounding box.
  const inv = cam.matrixWorldInverse;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < 8; i++) {
    const v = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv);
    minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
    minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
  }
  const pad = kind === "ingredient" ? 0.06 : 0.04;
  const w = (maxX - minX) * (1 + pad * 2);
  const h = (maxY - minY) * (1 + pad * 2) + (kind === "burger" ? 0.6 : 0);
  const half = Math.max(w, kind === "ingredient" ? h : 0) / 2;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2 - (kind === "burger" ? 0.3 : 0);
  const aspect = kind === "ingredient" ? 1 : Math.min(2.4, Math.max(0.35, h / w));
  cam.left = cx - half;
  cam.right = cx + half;
  cam.top = cy + half * aspect;
  cam.bottom = cy - half * aspect;
  cam.updateProjectionMatrix();

  const W = Math.round(px), H = Math.round(px * aspect);
  r.setPixelRatio(1);
  r.setSize(W, H, false);
  r.render(scene, cam);
  const url = r.domElement.toDataURL("image/png");
  scene.remove(group);
  disposeObject(group);
  return { url, aspect };
}

function flush() {
  scheduled = false;
  const start = performance.now();
  while (queue.length) {
    const job = queue.shift()!;
    let shot: Shot | null = null;
    try {
      shot = render(job.keys, job.kind, job.px);
    } catch {
      shot = null;
    }
    if (shot) cache.set(job.id, shot);
    for (const cb of waiting.get(job.id) ?? []) cb(shot);
    waiting.delete(job.id);
    // Stay responsive: yield every ~12 ms.
    if (performance.now() - start > 12 && queue.length) {
      schedule();
      return;
    }
  }
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (ric) ric(flush, { timeout: 120 });
  else setTimeout(flush, 16);
}

export function shotId(keys: readonly string[], kind: ShotKind, px: number): string {
  const bucket = px <= 128 ? 128 : px <= 256 ? 256 : px <= 512 ? 512 : 768;
  return `${kind}:${bucket}:${keys.join("|")}`;
}

export function peekShot(id: string): Shot | null {
  return cache.get(id) ?? null;
}

export function requestShot(keys: readonly string[], kind: ShotKind, px: number, cb: (s: Shot | null) => void): () => void {
  const id = shotId(keys, kind, px);
  const hit = cache.get(id);
  if (hit) {
    cb(hit);
    return () => {};
  }
  const list = waiting.get(id);
  if (list) list.push(cb);
  else {
    waiting.set(id, [cb]);
    const bucket = Number(id.split(":")[1]);
    queue.push({ id, keys: [...keys], kind, px: bucket });
    schedule();
  }
  return () => {
    const l = waiting.get(id);
    if (l) {
      const i = l.indexOf(cb);
      if (i >= 0) l.splice(i, 1);
    }
  };
}
