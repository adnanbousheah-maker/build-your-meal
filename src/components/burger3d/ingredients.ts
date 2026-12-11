/**
 * Every burger ingredient, modelled in code (units: centimetres, y up, the
 * layer sits on y = 0). No downloaded models: one consistent, appetising
 * style, no licences to track, and tiny bundles.
 */
import * as THREE from "three";
import { fbm, hashString, noise3, rng, smooth } from "./noise";
import { jalapenoTop, paperCheck, pickleTop, swissHoles, tomatoTop, woodTop } from "./textures";

export type Entry = "drop" | "lid" | "squeeze" | "stage";

export interface Built {
  object: THREE.Group;
  /** How much height this layer adds to the stack. */
  thickness: number;
  entry: Entry;
}

type RGB = [number, number, number];
const col = (hex: string) => new THREE.Color(hex);
const mix = (a: THREE.Color, b: THREE.Color, t: number) => a.clone().lerp(b, Math.min(1, Math.max(0, t)));

/* ------------------------------------------------------------------ */
/* geometry helpers                                                    */
/* ------------------------------------------------------------------ */

function lathe(profile: [number, number][], segs = 72): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)), segs);
  return g;
}

/** Fill a "color" attribute from a function of position and normal. */
function paint(g: THREE.BufferGeometry, fn: (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color) {
  g.computeVertexNormals();
  const pos = g.getAttribute("position");
  const nor = g.getAttribute("normal");
  const out = new Float32Array(pos.count * 3);
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(nor, i);
    const c = fn(p, n);
    out[i * 3] = c.r;
    out[i * 3 + 1] = c.g;
    out[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(out, 3));
}

/** Move every vertex; normals are recomputed afterwards. */
function displace(g: THREE.BufferGeometry, fn: (p: THREE.Vector3) => void) {
  const pos = g.getAttribute("position");
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    fn(p);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
}

/**
 * A disc with an organic outline, as a polar grid (good for sauce, egg,
 * lettuce, melted cheese). radius(θ) sets the outline, height(r01, θ, x, z)
 * the surface.
 */
function polarDisc(
  radius: (a: number) => number,
  height: (r01: number, a: number, x: number, z: number) => number,
  rings = 16,
  segs = 96,
): THREE.BufferGeometry {
  const verts: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  verts.push(0, height(0, 0, 0, 0), 0);
  uvs.push(0.5, 0.5);
  for (let i = 1; i <= rings; i++) {
    const t = i / rings;
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const R = radius(a) * t;
      const x = Math.cos(a) * R, z = Math.sin(a) * R;
      verts.push(x, height(t, a, x, z), z);
      uvs.push(0.5 + Math.cos(a) * t * 0.5, 0.5 + Math.sin(a) * t * 0.5);
    }
  }
  for (let j = 0; j < segs; j++) idx.push(0, 1 + ((j + 1) % segs), 1 + j);
  for (let i = 1; i < rings; i++) {
    const a0 = 1 + (i - 1) * segs, a1 = 1 + i * segs;
    for (let j = 0; j < segs; j++) {
      const j1 = (j + 1) % segs;
      idx.push(a0 + j, a0 + j1, a1 + j, a0 + j1, a1 + j1, a1 + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function std(opts: THREE.MeshStandardMaterialParameters) {
  return new THREE.MeshStandardMaterial({ vertexColors: true, ...opts });
}
/** Phones get MeshStandard: clearcoat, sheen and transmission cost shader time and barely show at that size. */
let cheap = false;
export function setCheapMaterials(v: boolean) {
  cheap = v;
}
const PHYSICAL_ONLY = ["clearcoat", "clearcoatRoughness", "sheen", "sheenColor", "sheenRoughness", "transmission", "thickness", "ior", "specularIntensity", "specularColor", "iridescence"];
function phys(opts: THREE.MeshPhysicalMaterialParameters): THREE.MeshStandardMaterial {
  if (!cheap) return new THREE.MeshPhysicalMaterial(opts);
  const o: Record<string, unknown> = { ...opts };
  const coat = typeof opts.clearcoat === "number" ? opts.clearcoat : 0;
  for (const k of PHYSICAL_ONLY) delete o[k];
  const rough = typeof opts.roughness === "number" ? opts.roughness : 1;
  o.roughness = Math.max(0.12, rough * (1 - coat * 0.25));
  return new THREE.MeshStandardMaterial(o as THREE.MeshStandardMaterialParameters);
}

function glossy(opts: THREE.MeshPhysicalMaterialParameters) {
  return phys({ vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.18, ...opts });
}

function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[]) {
  const me = new THREE.Mesh(g, m);
  me.castShadow = true;
  me.receiveShadow = true;
  return me;
}

/* ------------------------------------------------------------------ */
/* buns                                                                */
/* ------------------------------------------------------------------ */

interface BunStyle {
  top: string;
  rim: string;
  crumb: string;
  seeds: string | null;
  gloss: number;
}
const BUNS: Record<string, BunStyle> = {
  sesame: { top: "#b8621e", rim: "#e5a557", crumb: "#f1d59f", seeds: "#f6e8c4", gloss: 0.35 },
  brioche: { top: "#8f3f12", rim: "#d98a3d", crumb: "#f5d79b", seeds: null, gloss: 1 },
  black: { top: "#26211f", rim: "#3b3330", crumb: "#5a4f49", seeds: "#efe7d6", gloss: 0.5 },
};

function bunTop(style: BunStyle, seed: number): Built {
  const prof: [number, number][] = [[0, 0], [2.5, 0], [4.7, 0], [5.25, 0.08], [5.55, 0.4]];
  for (let i = 1; i <= 16; i++) {
    const a = (i / 16) * (Math.PI / 2);
    prof.push([5.62 * Math.pow(Math.cos(a), 0.72), 0.45 + 3.15 * Math.pow(Math.sin(a), 0.9)]);
  }
  const g = lathe(prof, 80);
  const top = col(style.top), rim = col(style.rim), crumb = col(style.crumb);
  displace(g, (p) => {
    const k = noise3(p.x * 0.6, p.y * 0.6, p.z * 0.6, seed) * 0.08;
    if (p.y > 0.05) {
      p.x *= 1 + k;
      p.z *= 1 + k;
    }
  });
  paint(g, (p, n) => {
    if (p.y < 0.03 && n.y < -0.5) return crumb.clone().multiplyScalar(0.92 + noise3(p.x * 3, 0, p.z * 3, seed) * 0.06);
    const t = smooth(0.25, 2.6, p.y);
    const c = mix(rim, top, t);
    const m = fbm(p.x * 1.3, p.y * 1.3, p.z * 1.3, seed) * 0.08;
    return c.multiplyScalar(1 + m);
  });
  const group = new THREE.Group();
  group.add(
    mesh(
      g,
      phys({
        vertexColors: true,
        roughness: 0.62 - style.gloss * 0.3,
        clearcoat: style.gloss * 0.6,
        clearcoatRoughness: 0.35,
        sheen: 0.4,
        sheenColor: col("#ffd9a0"),
      }),
    ),
  );
  if (style.seeds) {
    const r = rng(seed);
    const count = 78;
    const seedGeo = new THREE.SphereGeometry(1, 8, 6);
    const inst = new THREE.InstancedMesh(seedGeo, new THREE.MeshStandardMaterial({ color: style.seeds, roughness: 0.5 }), count);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(0.19, 0.075, 0.11);
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < count; i++) {
      const a = 0.32 + r() * 1.12; // avoid the very top and the rim
      const th = r() * Math.PI * 2;
      const rad = 5.62 * Math.pow(Math.cos(a), 0.72);
      const y = 0.45 + 3.15 * Math.pow(Math.sin(a), 0.9);
      const pos = new THREE.Vector3(Math.cos(th) * rad, y + 0.02, Math.sin(th) * rad);
      const normal = new THREE.Vector3(Math.cos(th) * Math.cos(a), Math.sin(a) * 1.4, Math.sin(th) * Math.cos(a)).normalize();
      q.setFromUnitVectors(up, normal);
      const spin = new THREE.Quaternion().setFromAxisAngle(normal, r() * Math.PI);
      m.compose(pos, spin.multiply(q), s);
      inst.setMatrixAt(i, m);
    }
    inst.castShadow = true;
    group.add(inst);
  }
  return { object: group, thickness: 3.6, entry: "lid" };
}

function bunBottom(style: BunStyle, seed: number): Built {
  const prof: [number, number][] = [
    [0, 0], [4.9, 0], [5.35, 0.1], [5.6, 0.5], [5.64, 1.05], [5.52, 1.5], [5.28, 1.74], [4.9, 1.8], [3, 1.82], [0, 1.82],
  ];
  const g = lathe(prof, 80);
  const crust = col(style.rim), crumb = col(style.crumb), toast = col(style.crumb).multiplyScalar(0.78);
  paint(g, (p, n) => {
    if (n.y > 0.6 && p.y > 1.6) {
      const r = Math.hypot(p.x, p.z);
      return mix(crumb, toast, smooth(2.5, 5.2, r)).multiplyScalar(1 + noise3(p.x * 2, 0, p.z * 2, seed) * 0.07);
    }
    return crust.clone().multiplyScalar(0.92 + fbm(p.x, p.y, p.z, seed) * 0.1);
  });
  const group = new THREE.Group();
  group.add(mesh(g, std({ roughness: 0.7 })));
  return { object: group, thickness: 1.82, entry: "drop" };
}

/* ------------------------------------------------------------------ */
/* patties                                                             */
/* ------------------------------------------------------------------ */

interface PattyStyle {
  base: string;
  dark: string;
  light: string;
  radius: number;
  height: number;
  bump: number;
  freq: number;
  grill: boolean;
  specks?: string[];
}
const PATTIES: Record<string, PattyStyle> = {
  patty_beef: { base: "#5b3220", dark: "#2b160c", light: "#8a5236", radius: 5.45, height: 1.35, bump: 0.12, freq: 1.6, grill: true },
  patty_chicken_crispy: { base: "#cc8530", dark: "#8a4d17", light: "#f0b962", radius: 5.75, height: 1.45, bump: 0.2, freq: 2.8, grill: false },
  patty_veggie: { base: "#6d5a2f", dark: "#3d3118", light: "#94824a", radius: 5.3, height: 1.3, bump: 0.13, freq: 2, grill: true, specks: ["#5c8a34", "#c8402a", "#e5c54a"] },
};

function patty(st: PattyStyle, seed: number): Built {
  const R = st.radius, H = st.height;
  const prof: [number, number][] = [];
  for (let i = 0; i <= 6; i++) prof.push([(i / 6) * (R - 0.6), 0]);
  for (let i = 1; i <= 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI;
    prof.push([R - 0.6 + Math.cos(a) * 0.6, H / 2 + Math.sin(a) * (H / 2)]);
  }
  for (let i = 5; i >= 0; i--) prof.push([(i / 6) * (R - 0.6), H]);
  const g = lathe(prof, 96);
  displace(g, (p) => {
    const r = Math.hypot(p.x, p.z);
    const k = fbm(p.x * st.freq * 0.35, p.y * st.freq * 0.35, p.z * st.freq * 0.35, seed);
    if (r > 0.01) {
      const f = 1 + (k * st.bump * 1.6) / Math.max(R, 1) * (r / R);
      p.x *= f * (st === PATTIES.patty_chicken_crispy ? 1.04 : 1);
      p.z *= f;
    }
    p.y += k * st.bump * (p.y > H / 2 ? 1 : -0.4);
    p.y += noise3(p.x * st.freq * 1.6, p.y, p.z * st.freq * 1.6, seed + 3) * st.bump * 0.6;
  });
  const base = col(st.base), dark = col(st.dark), light = col(st.light);
  const specks = st.specks?.map(col);
  paint(g, (p, n) => {
    let c = mix(base, light, fbm(p.x * 1.4, p.y * 1.4, p.z * 1.4, seed + 1) * 0.5 + 0.2);
    const char = smooth(0.25, 0.7, fbm(p.x * 0.9, p.y * 0.9, p.z * 0.9, seed + 2));
    c = mix(c, dark, char * 0.8);
    if (st.grill && n.y > 0.5) {
      const u = (p.x * 0.8 + p.z * 0.6) / 1.5;
      const f = u - Math.floor(u);
      if (f < 0.16) c = mix(c, dark, 0.85).multiplyScalar(0.7);
    }
    if (specks && noise3(p.x * 6, p.y * 6, p.z * 6, seed + 9) > 0.62) {
      c = specks[Math.abs(Math.floor(noise3(p.x * 3, p.y, p.z * 3, seed) * 10)) % specks.length]!.clone();
    }
    return c;
  });
  const group = new THREE.Group();
  group.add(mesh(g, glossy({ roughness: st.grill ? 0.72 : 0.6, clearcoat: st.grill ? 0.25 : 0.1, clearcoatRoughness: 0.5 })));
  return { object: group, thickness: H + st.bump * 0.8, entry: "drop" };
}

/* ------------------------------------------------------------------ */
/* cheese                                                              */
/* ------------------------------------------------------------------ */

function cheeseSlice(color: string, seed: number, holes = false): Built {
  const g = new THREE.PlaneGeometry(9.8, 9.8, 64, 64);
  g.rotateX(-Math.PI / 2);
  g.rotateY(0.35 + (seed % 7) * 0.05);
  displace(g, (p) => {
    const r = Math.hypot(p.x, p.z);
    // Flat on top, then melts over the patty's edge (Ø ≈ 10.9).
    const over = Math.max(0, r - 5.0);
    const dropDown = Math.pow(over, 1.2) * 1.15;
    p.y = 0.24 - r * 0.012 - dropDown + noise3(p.x * 0.5, 0, p.z * 0.5, seed) * 0.08 * over;
    if (over > 0) {
      const pull = (5.0 + Math.min(over, 0.45) + Math.max(0, over - 0.45) * 0.25) / r;
      p.x *= pull;
      p.z *= pull;
    }
    p.y = Math.max(p.y, -0.95);
  });
  const c0 = col(color);
  paint(g, (p) => c0.clone().multiplyScalar(1 + noise3(p.x, 0, p.z, seed) * 0.05 - Math.max(0, -p.y) * 0.05));
  const m = glossy({ roughness: 0.38, clearcoat: 0.45, side: THREE.DoubleSide, sheen: 0.12, sheenColor: col("#ffe2a0") });
  if (holes) {
    m.alphaMap = swissHoles();
    m.alphaTest = 0.5;
  }
  const group = new THREE.Group();
  group.add(mesh(g, m));
  return { object: group, thickness: 0.3, entry: "drop" };
}

function mozzarella(seed: number): Built {
  const g = polarDisc(
    (a) => 5.6 + fbm(Math.cos(a) * 2, Math.sin(a) * 2, 0, seed) * 0.9,
    (t, a) => 0.12 - Math.pow(Math.max(0, t - 0.82) * 5.5, 1.8) * 0.45 + noise3(Math.cos(a) * 3, Math.sin(a) * 3, t, seed) * 0.04,
    18,
    112,
  );
  paint(g, (p) => col("#f7f0dc").multiplyScalar(1 + noise3(p.x, p.y, p.z, seed) * 0.03));
  const group = new THREE.Group();
  group.add(mesh(g, glossy({ roughness: 0.3, clearcoat: 0.6, side: THREE.DoubleSide, sheen: 0.5, sheenColor: col("#ffffff") })));
  return { object: group, thickness: 0.25, entry: "drop" };
}

function halloumi(seed: number): Built {
  const group = new THREE.Group();
  const base = col("#efe2b9"), grill = col("#6b4019");
  for (let i = 0; i < 3; i++) {
    const g = new THREE.BoxGeometry(8.6 - Math.abs(i - 1) * 1.6, 0.75, 2.6, 24, 2, 8);
    displace(g, (p) => {
      p.y += noise3(p.x * 0.6, p.y, p.z * 0.6, seed + i) * 0.06;
      const ex = Math.abs(p.x) / 4.3, ez = Math.abs(p.z) / 1.3;
      if (ex > 0.9 || ez > 0.9) p.y *= 0.9;
    });
    paint(g, (p, n) => {
      let c = base.clone().multiplyScalar(1 + noise3(p.x * 2, p.y, p.z * 2, seed) * 0.05);
      if (n.y > 0.5) {
        const u = (p.x - p.z * 0.4) / 1.4;
        const f = u - Math.floor(u);
        if (f < 0.22) c = mix(c, grill, 0.75);
        else c = mix(c, col("#d9a75c"), 0.25);
      }
      return c;
    });
    const me = mesh(g, std({ roughness: 0.55 }));
    me.position.set(0, 0.38, (i - 1) * 2.7);
    me.rotation.y = 0.12 * (i - 1);
    group.add(me);
  }
  group.rotation.y = 0.5;
  return { object: group, thickness: 0.78, entry: "drop" };
}

/* ------------------------------------------------------------------ */
/* vegetables                                                          */
/* ------------------------------------------------------------------ */

function lettuce(seed: number): Built {
  const group = new THREE.Group();
  const inner = col("#cfe1a0"), outer = col("#4f9636"), vein = col("#e6f2c4");
  for (let k = 0; k < 2; k++) {
    const s = seed + k * 13;
    const g = polarDisc(
      (a) => 6.1 + fbm(Math.cos(a) * 1.6, Math.sin(a) * 1.6, k, s) * 0.8,
      (t, a) => {
        const ruffle = Math.sin(a * 13 + fbm(Math.cos(a), Math.sin(a), k, s) * 4) * 0.5 * Math.pow(t, 2.6);
        return 0.15 + ruffle - Math.pow(Math.max(0, t - 0.72), 2) * 4 + fbm(Math.cos(a) * 3 * t, Math.sin(a) * 3 * t, k, s) * 0.12;
      },
      18,
      128,
    );
    paint(g, (p) => {
      const r = Math.hypot(p.x, p.z) / 6.2;
      let c = mix(inner, outer, smooth(0.15, 0.95, r));
      const a = Math.atan2(p.z, p.x);
      const v = Math.abs(Math.sin(a * 7 + k));
      if (v < 0.06 && r < 0.85) c = mix(c, vein, 0.7);
      return c.multiplyScalar(1 + noise3(p.x * 2, p.y * 2, p.z * 2, s) * 0.08);
    });
    const me = mesh(g, glossy({ roughness: 0.42, clearcoat: 0.3, side: THREE.DoubleSide, sheen: 0.6, sheenColor: col("#e8ffb0") }));
    me.rotation.y = k * 1.3;
    me.position.y = k * 0.12;
    group.add(me);
  }
  return { object: group, thickness: 0.55, entry: "drop" };
}

function slices(
  make: (i: number, r: () => number) => THREE.Object3D,
  spots: [number, number, number][],
  seed: number,
): THREE.Group {
  const r = rng(seed);
  const group = new THREE.Group();
  spots.forEach(([x, z, y], i) => {
    const o = make(i, r);
    o.position.set(x, y, z);
    o.rotation.y = r() * Math.PI * 2;
    o.rotation.x += (r() - 0.5) * 0.08;
    group.add(o);
  });
  return group;
}

function texturedDisc(radius: number, h: number, top: THREE.Texture, side: string, segs = 48, ridged = 0) {
  const g = new THREE.CylinderGeometry(radius, radius, h, segs, 1);
  if (ridged) {
    displace(g, (p) => {
      const a = Math.atan2(p.z, p.x);
      const r = Math.hypot(p.x, p.z);
      if (r > radius * 0.98) {
        const f = 1 + Math.sin(a * 14) * ridged;
        p.x *= f;
        p.z *= f;
      }
    });
  }
  const sideM = phys({ color: side, roughness: 0.4, clearcoat: 0.5 });
  const capM = phys({ map: top, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const me = mesh(g, [sideM, capM, capM]);
  me.position.y = h / 2;
  return me;
}

function tomato(seed: number): Built {
  const tex = tomatoTop();
  const group = slices(() => texturedDisc(3.6, 0.5, tex, "#c4170c", 48), [[-1.7, -0.9, 0], [1.8, 1.0, 0.12], [0.6, -2.4, 0.06]], seed);
  group.children.forEach((c, i) => (c.rotation.z = (i - 1) * 0.04));
  return { object: group, thickness: 0.68, entry: "drop" };
}

function pickles(seed: number): Built {
  const tex = pickleTop();
  const spots: [number, number, number][] = [[-2.6, -1.2, 0], [2.4, -1.8, 0.04], [0, 2.6, 0.02], [-1.2, 1.4, 0.2], [2.3, 1.6, 0.16], [0.4, -0.3, 0.22]];
  const group = slices(() => texturedDisc(1.55, 0.2, tex, "#5d7a24", 36, 0.025), spots, seed);
  return { object: group, thickness: 0.4, entry: "drop" };
}

function jalapeno(seed: number): Built {
  const tex = jalapenoTop();
  const spots: [number, number, number][] = [];
  const r = rng(seed);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + r() * 0.4;
    const d = i % 2 ? 3.4 : 1.7;
    spots.push([Math.cos(a) * d, Math.sin(a) * d, (i % 3) * 0.05]);
  }
  const group = slices(() => texturedDisc(0.95, 0.18, tex, "#2a6014", 28), spots, seed);
  return { object: group, thickness: 0.32, entry: "drop" };
}

function onion(seed: number, color = "#a8467f"): Built {
  const group = new THREE.Group();
  const skin = phys({ color, roughness: 0.3, clearcoat: 0.8 });
  const flesh = phys({ color: "#f1e4ee", roughness: 0.3, clearcoat: 0.8 });
  const centers: [number, number][] = [[-1.6, -0.8], [1.8, 1.2]];
  centers.forEach(([cx, cz], s) => {
    for (let i = 0; i < 4; i++) {
      const rr = 1.0 + i * 0.62;
      const arc = i === 3 ? Math.PI * 1.4 : Math.PI * 2;
      const g = new THREE.TorusGeometry(rr, 0.13, 8, 64, arc);
      g.scale(1, 1, 0.55);
      g.rotateX(Math.PI / 2);
      const me = mesh(g, i % 2 ? skin : flesh);
      me.position.set(cx, 0.1 + s * 0.08, cz);
      me.rotation.y = seed * 0.3 + s + i;
      group.add(me);
    }
  });
  return { object: group, thickness: 0.3, entry: "drop" };
}

function mushroom(seed: number): Built {
  const shape = new THREE.Shape();
  shape.moveTo(-1.5, 0);
  shape.bezierCurveTo(-1.6, 1.4, 1.6, 1.4, 1.5, 0);
  shape.lineTo(0.45, 0);
  shape.lineTo(0.4, -1.3);
  shape.quadraticCurveTo(0, -1.45, -0.4, -1.3);
  shape.lineTo(-0.45, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 18 });
  geo.rotateX(-Math.PI / 2);
  const cut = col("#c99a68"), edge = col("#5e3a1e");
  paint(geo, (p) => mix(cut, edge, smooth(0.9, 1.6, Math.hypot(p.x, p.z * 0.9))).multiplyScalar(1 + noise3(p.x * 3, p.y, p.z * 3, seed) * 0.12));
  const mat = glossy({ roughness: 0.45, clearcoat: 0.6 });
  const spots: [number, number, number][] = [[-2.4, -1.4, 0], [2.2, -1.6, 0.05], [0.2, 2.4, 0.02], [-2.0, 1.6, 0.12], [2.4, 1.5, 0.1], [0, -0.1, 0.2]];
  const group = slices(() => mesh(geo, mat), spots, seed);
  return { object: group, thickness: 0.45, entry: "drop" };
}

/* ------------------------------------------------------------------ */
/* sauces                                                              */
/* ------------------------------------------------------------------ */

const SAUCES: Record<string, string> = {
  sauce_ketchup: "#b8160c",
  sauce_mayo: "#f6eccb",
  sauce_garlic: "#fbf7ec",
  sauce_bbq: "#5a1f0b",
  sauce_spicy: "#e2431a",
  sauce_mustard: "#e3b20f",
  sauce_house: "#e58e6a",
};

function sauce(color: string, seed: number): Built {
  const R = (a: number) => 5.0 + fbm(Math.cos(a) * 1.8, Math.sin(a) * 1.8, 0, seed) * 1.0;
  const g = polarDisc(R, (t) => 0.2 * (1 - Math.pow(t, 3.5)) + 0.02, 12, 96);
  const c0 = col(color);
  paint(g, (p) => c0.clone().multiplyScalar(1 + noise3(p.x * 2, 0, p.z * 2, seed) * 0.04));
  const mat = glossy({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide });
  const group = new THREE.Group();
  group.add(mesh(g, mat));
  // drips over the edge of whatever is below
  const r = rng(seed);
  const dripMat = phys({ color, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
  // A few short drips, like a real squeeze (not a fence).
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + r() * 1.4;
    const len = 0.15 + r() * 0.45;
    const rad = R(a) * 1.0;
    const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 10), dripMat);
    tongue.scale.set(1, 0.4, 1.5);
    tongue.position.set(Math.cos(a) * rad, 0.1, Math.sin(a) * rad);
    tongue.rotation.y = -a;
    group.add(tongue);
    const dm = mesh(new THREE.CapsuleGeometry(0.17 + r() * 0.06, len, 4, 10), dripMat);
    dm.position.set(Math.cos(a) * (rad + 0.3), 0.02 - len / 2, Math.sin(a) * (rad + 0.3));
    group.add(dm);
  }
  return { object: group, thickness: 0.18, entry: "squeeze" };
}

/* ------------------------------------------------------------------ */
/* extras                                                              */
/* ------------------------------------------------------------------ */

function bacon(seed: number): Built {
  const group = new THREE.Group();
  const meat = col("#9e2f20"), fat = col("#f0c7a2"), crisp = col("#5e1c0f");
  for (let k = 0; k < 2; k++) {
    const g = new THREE.PlaneGeometry(11, 2.3, 80, 8);
    g.rotateX(-Math.PI / 2);
    displace(g, (p) => {
      p.y = Math.sin(p.x * 1.25 + k * 1.7) * 0.32 + noise3(p.x * 0.8, k, p.z, seed) * 0.08;
      const over = Math.max(0, Math.abs(p.x) - 4.6);
      p.y -= over * over * 0.35;
    });
    paint(g, (p) => {
      const v = (p.z + 1.15) / 2.3;
      const band = Math.sin(v * Math.PI * 3.2 + noise3(p.x * 0.6, 0, k, seed) * 1.5);
      let c = band > 0.35 ? fat.clone() : meat.clone();
      c = mix(c, crisp, smooth(0.25, 0.7, noise3(p.x * 1.2, k, p.z, seed + 4)) * 0.8);
      const edge = Math.min(v, 1 - v);
      if (edge < 0.08) c = mix(c, crisp, 0.7);
      return c;
    });
    const me = mesh(g, glossy({ roughness: 0.45, clearcoat: 0.5, side: THREE.DoubleSide }));
    me.position.set(0, 0.3 + k * 0.12, (k - 0.5) * 2.2);
    me.rotation.y = (k - 0.5) * 0.35;
    group.add(me);
  }
  return { object: group, thickness: 0.6, entry: "drop" };
}

function egg(seed: number): Built {
  const group = new THREE.Group();
  const white = col("#fbf8ee"), brown = col("#d39a4e");
  const g = polarDisc(
    (a) => 5.0 + fbm(Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0, seed) * 1.2,
    (t, a) => 0.3 * (1 - Math.pow(t, 2.5)) + noise3(Math.cos(a) * 4 * t, Math.sin(a) * 4 * t, 1, seed) * 0.05 - Math.pow(Math.max(0, t - 0.85) * 6, 2) * 0.25,
    16,
    120,
  );
  paint(g, (p) => {
    const r = Math.hypot(p.x, p.z) / 5.4;
    return mix(white, brown, smooth(0.86, 1.05, r + noise3(p.x * 2, 0, p.z * 2, seed) * 0.05));
  });
  group.add(mesh(g, glossy({ roughness: 0.25, clearcoat: 0.7, side: THREE.DoubleSide })));
  const yolk = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 40, 20),
    phys({ color: "#f59a0e", roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.6, sheenColor: col("#ffd27a") }),
  );
  yolk.scale.set(1, 0.5, 1);
  yolk.position.set(0.5, 0.22, -0.3);
  yolk.castShadow = true;
  group.add(yolk);
  return { object: group, thickness: 0.75, entry: "drop" };
}

function onionRings(seed: number): Built {
  const group = new THREE.Group();
  const gold = col("#d4923a"), deep = col("#a8601e"), pale = col("#f0c878");
  [[-1.8, 0, -0.6, 0.06], [1.9, 0.25, 0.8, -0.12]].forEach(([x, y, z, tilt], i) => {
    const g = new THREE.TorusGeometry(2.1, 0.62, 18, 64);
    g.rotateX(Math.PI / 2);
    displace(g, (p) => {
      const k = fbm(p.x * 1.8, p.y * 1.8, p.z * 1.8, seed + i) * 0.16;
      const r = Math.hypot(p.x, p.z);
      p.x *= 1 + k / Math.max(r, 0.5);
      p.z *= 1 + k / Math.max(r, 0.5);
      p.y *= 1 + k;
    });
    paint(g, (p) => mix(mix(gold, pale, noise3(p.x * 3, p.y * 3, p.z * 3, seed) * 0.5 + 0.3), deep, smooth(0.3, 0.8, noise3(p.x, p.y * 2, p.z, seed + 5))));
    const me = mesh(g, glossy({ roughness: 0.55, clearcoat: 0.3 }));
    me.position.set(x!, 0.62 + y!, z!);
    me.rotation.z = tilt!;
    group.add(me);
  });
  return { object: group, thickness: 1.35, entry: "drop" };
}

function avocado(seed: number): Built {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 3.4, Math.PI * 0.12, Math.PI * 0.88, false);
  shape.absarc(0, -0.2, 2.6, Math.PI * 0.86, Math.PI * 0.14, true);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.38, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 24 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 2.9);
  const inner = col("#d8e47a"), mid = col("#9cc04a"), skin = col("#2f4a17");
  paint(geo, (p) => {
    const r = Math.hypot(p.x, p.z - 2.9 + 2.9);
    const d = Math.hypot(p.x, p.z);
    const t = smooth(2.6, 3.4, d);
    const c = mix(inner, mid, t * 1.2);
    return d > 3.3 ? skin.clone() : c.multiplyScalar(1 + noise3(p.x * 2, p.y, p.z * 2 + r, seed) * 0.04);
  });
  const mat = glossy({ roughness: 0.3, clearcoat: 0.6 });
  const group = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const me = mesh(geo, mat);
    me.rotation.y = -0.9 + i * 0.45 + Math.PI;
    me.position.set(0, 0.03 + i * 0.04, 0);
    group.add(me);
  }
  return { object: group, thickness: 0.48, entry: "drop" };
}

/* ------------------------------------------------------------------ */
/* stages                                                              */
/* ------------------------------------------------------------------ */

function board(): Built {
  const group = new THREE.Group();
  const g = new THREE.CylinderGeometry(7.4, 7.2, 1.1, 72, 1);
  const side = new THREE.MeshStandardMaterial({ color: "#8a5a2e", roughness: 0.75 });
  const top = new THREE.MeshStandardMaterial({ map: woodTop(), roughness: 0.65 });
  const me = mesh(g, [side, top, side]);
  me.position.y = 0.55;
  group.add(me);
  return { object: group, thickness: 1.1, entry: "stage" };
}

function wrapPaper(seed: number): Built {
  const g = new THREE.PlaneGeometry(20, 20, 40, 40);
  g.rotateX(-Math.PI / 2);
  displace(g, (p) => {
    const r = Math.hypot(p.x, p.z);
    p.y = Math.max(0, r - 7) * 0.12 + Math.abs(noise3(p.x * 0.35, 0, p.z * 0.35, seed)) * 0.35 * smooth(5, 9, r);
  });
  const tex = paperCheck();
  const group = new THREE.Group();
  const me = mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide }));
  me.rotation.y = 0.4;
  group.add(me);
  return { object: group, thickness: 0.02, entry: "stage" };
}

/* ------------------------------------------------------------------ */
/* registry                                                            */
/* ------------------------------------------------------------------ */

const BUILDERS: Record<string, (seed: number) => Built> = {
  bun_sesame_top: (s) => bunTop(BUNS.sesame!, s),
  bun_brioche_top: (s) => bunTop(BUNS.brioche!, s),
  bun_black_top: (s) => bunTop(BUNS.black!, s),
  bun_sesame_bottom: (s) => bunBottom(BUNS.sesame!, s),
  bun_brioche_bottom: (s) => bunBottom(BUNS.brioche!, s),
  bun_black_bottom: (s) => bunBottom(BUNS.black!, s),
  patty_beef: (s) => patty(PATTIES.patty_beef!, s),
  patty_chicken_crispy: (s) => patty(PATTIES.patty_chicken_crispy!, s),
  patty_veggie: (s) => patty(PATTIES.patty_veggie!, s),
  cheese_cheddar: (s) => cheeseSlice("#f08c00", s),
  cheese_swiss: (s) => cheeseSlice("#f1dc8e", s, true),
  cheese_mozzarella: (s) => mozzarella(s),
  cheese_halloumi: (s) => halloumi(s),
  lettuce: (s) => lettuce(s),
  tomato: (s) => tomato(s),
  onion: (s) => onion(s),
  jalapeno: (s) => jalapeno(s),
  pickles: (s) => pickles(s),
  mushroom: (s) => mushroom(s),
  beef_bacon: (s) => bacon(s),
  egg: (s) => egg(s),
  onion_rings_fried: (s) => onionRings(s),
  avocado: (s) => avocado(s),
  board: () => board(),
  wrap_paper: (s) => wrapPaper(s),
  ...Object.fromEntries(Object.entries(SAUCES).map(([k, c]) => [k, (s: number) => sauce(c, s)])),
};

export function hasIngredient(key: string): boolean {
  return key in BUILDERS;
}

/** Every key with a 3D builder (keys.ts must list the same ones). */
export function ingredientKeys(): string[] {
  return Object.keys(BUILDERS);
}

/** Build a fresh 3D ingredient. `variant` adds small per-layer variety. */
export function buildIngredient(key: string, variant = 0): Built | null {
  const make = BUILDERS[key];
  if (!make) return null;
  return make((hashString(key) + variant * 7919) >>> 0);
}

/** Free GPU memory (shared canvas textures are kept). */
export function disposeObject(obj: THREE.Object3D) {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      for (const v of Object.values(mat)) {
        if (v instanceof THREE.Texture && !v.userData.shared) v.dispose();
      }
      mat.dispose();
    }
  });
}

export type { RGB };
