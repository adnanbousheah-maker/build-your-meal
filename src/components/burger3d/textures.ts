/**
 * Canvas-painted textures for the 3D ingredients. Everything is drawn in
 * code at runtime, so there are no image files and no third-party art.
 */
import * as THREE from "three";
import { rng } from "./noise";

const cache = new Map<string, THREE.CanvasTexture>();

function make(key: string, size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, color = true): THREE.CanvasTexture {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  draw(g, size);
  const tex = new THREE.CanvasTexture(c);
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData.shared = true;
  cache.set(key, tex);
  return tex;
}

function blob(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, wobble = 0.18, rnd = Math.random) {
  g.fillStyle = color;
  g.beginPath();
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (1 + (rnd() - 0.5) * wobble);
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.fill();
}

/** Tomato cross-section: skin, flesh, seed pockets. */
export function tomatoTop(): THREE.CanvasTexture {
  return make("tomato", 512, (g, s) => {
    const r = rng(11);
    const c = s / 2;
    g.fillStyle = "#b8180f";
    g.fillRect(0, 0, s, s);
    const grd = g.createRadialGradient(c, c, s * 0.05, c, c, s * 0.5);
    grd.addColorStop(0, "#f2593b");
    grd.addColorStop(0.82, "#e0321f");
    grd.addColorStop(0.95, "#c51d12");
    grd.addColorStop(1, "#8f0f08");
    g.fillStyle = grd;
    g.beginPath();
    g.arc(c, c, s * 0.5, 0, Math.PI * 2);
    g.fill();
    // seed pockets
    const pockets = 5;
    for (let i = 0; i < pockets; i++) {
      const a = (i / pockets) * Math.PI * 2 + 0.3;
      const px = c + Math.cos(a) * s * 0.24, py = c + Math.sin(a) * s * 0.24;
      g.save();
      g.translate(px, py);
      g.rotate(a);
      const pg = g.createRadialGradient(0, 0, 2, 0, 0, s * 0.13);
      pg.addColorStop(0, "#ffb45a");
      pg.addColorStop(0.7, "#f6893e");
      pg.addColorStop(1, "rgba(240,80,50,0)");
      g.fillStyle = pg;
      g.beginPath();
      g.ellipse(0, 0, s * 0.13, s * 0.085, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#fff1b8";
      for (let k = 0; k < 7; k++) {
        g.beginPath();
        g.ellipse((r() - 0.5) * s * 0.15, (r() - 0.5) * s * 0.08, 5, 3, r() * 3, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
    // core + radial membranes
    g.strokeStyle = "rgba(255,170,140,0.55)";
    g.lineWidth = 6;
    for (let i = 0; i < pockets; i++) {
      const a = (i / pockets) * Math.PI * 2 + 0.3 + Math.PI / pockets;
      g.beginPath();
      g.moveTo(c, c);
      g.lineTo(c + Math.cos(a) * s * 0.4, c + Math.sin(a) * s * 0.4);
      g.stroke();
    }
    blob(g, c, c, s * 0.07, "#f7876a", 0.3, r);
  });
}

/** Pickle slice: ridged rim, pale flesh, seed ring. */
export function pickleTop(): THREE.CanvasTexture {
  return make("pickle", 256, (g, s) => {
    const r = rng(5);
    const c = s / 2;
    g.fillStyle = "#4d6b1f";
    g.fillRect(0, 0, s, s);
    const grd = g.createRadialGradient(c, c, 4, c, c, s * 0.5);
    grd.addColorStop(0, "#d8dd8a");
    grd.addColorStop(0.7, "#b8c463");
    grd.addColorStop(0.86, "#8ea23e");
    grd.addColorStop(1, "#3f5a17");
    g.fillStyle = grd;
    g.beginPath();
    g.arc(c, c, s * 0.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(250,248,210,0.85)";
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + r() * 0.3;
      g.beginPath();
      g.ellipse(c + Math.cos(a) * s * 0.2, c + Math.sin(a) * s * 0.2, 7, 4, a, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** Jalapeño ring: green skin, pale flesh, seeds. */
export function jalapenoTop(): THREE.CanvasTexture {
  return make("jalapeno", 256, (g, s) => {
    const r = rng(9);
    const c = s / 2;
    g.fillStyle = "#2f6b16";
    g.fillRect(0, 0, s, s);
    g.fillStyle = "#cfe08a";
    g.beginPath();
    g.arc(c, c, s * 0.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#e9efc0";
    g.beginPath();
    g.arc(c, c, s * 0.22, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#fffbe4";
    for (let i = 0; i < 8; i++) {
      const a = r() * Math.PI * 2, d = r() * s * 0.17;
      g.beginPath();
      g.ellipse(c + Math.cos(a) * d, c + Math.sin(a) * d, 8, 6, a, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** End-grain wood for the serving board. */
export function woodTop(): THREE.CanvasTexture {
  return make("wood", 512, (g, s) => {
    const r = rng(3);
    const c = s / 2;
    g.fillStyle = "#b5824f";
    g.fillRect(0, 0, s, s);
    for (let i = 60; i > 0; i--) {
      const rad = (i / 60) * s * 0.5;
      g.strokeStyle = i % 2 ? "rgba(120,72,36,0.28)" : "rgba(214,168,112,0.25)";
      g.lineWidth = 2 + r() * 4;
      g.beginPath();
      g.ellipse(c + (r() - 0.5) * 6, c + (r() - 0.5) * 6, rad, rad * 0.98, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = "rgba(60,30,10,0.25)";
    g.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const a = r() * Math.PI * 2;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * s * 0.1, c + Math.sin(a) * s * 0.1);
      g.lineTo(c + Math.cos(a) * s * (0.3 + r() * 0.2), c + Math.sin(a) * s * (0.3 + r() * 0.2));
      g.stroke();
    }
  });
}

/** Burger wrap paper: a soft red check. */
export function paperCheck(): THREE.CanvasTexture {
  const t = make("paper", 512, (g, s) => {
    g.fillStyle = "#fbf3e6";
    g.fillRect(0, 0, s, s);
    const n = 8;
    const w = s / n;
    g.fillStyle = "rgba(205,52,40,0.55)";
    for (let i = 0; i < n; i++) {
      g.fillRect(i * w + w * 0.25, 0, w * 0.5, s);
      g.fillRect(0, i * w + w * 0.25, s, w * 0.5);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Holes for Swiss cheese (alpha map: white = solid). */
export function swissHoles(): THREE.CanvasTexture {
  return make(
    "swiss",
    512,
    (g, s) => {
      const r = rng(21);
      g.fillStyle = "#fff";
      g.fillRect(0, 0, s, s);
      g.fillStyle = "#000";
      for (let i = 0; i < 9; i++) {
        g.beginPath();
        g.arc(s * (0.15 + r() * 0.7), s * (0.15 + r() * 0.7), s * (0.025 + r() * 0.04), 0, Math.PI * 2);
        g.fill();
      }
    },
    false,
  );
}

/** Soft round shadow under the burger. */
export function softShadow(): THREE.CanvasTexture {
  return make("shadow", 256, (g, s) => {
    const c = s / 2;
    const grd = g.createRadialGradient(c, c, 0, c, c, c);
    grd.addColorStop(0, "rgba(40,20,10,0.55)");
    grd.addColorStop(0.45, "rgba(40,20,10,0.32)");
    grd.addColorStop(1, "rgba(40,20,10,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
  });
}

/** A puff of steam. */
export function steamPuff(): THREE.CanvasTexture {
  return make("steam", 128, (g, s) => {
    const c = s / 2;
    const grd = g.createRadialGradient(c, c, 0, c, c, c);
    grd.addColorStop(0, "rgba(255,255,255,0.75)");
    grd.addColorStop(0.5, "rgba(255,255,255,0.28)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
  });
}
