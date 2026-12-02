/**
 * Renders the "share story" card (1080×1920 PNG) on a canvas: the customer's
 * burger drawn from the same pack layers, its name, facts and the brand.
 */
import { stackGeometry } from "@/engine/stack";
import type { ResolvedLayer } from "@/engine/pack";

export interface ShareCardInput {
  layers: ResolvedLayer[];
  canvasWidth: number;
  brand: string;
  ink: string;
  paper: string;
  eyebrow: string;
  title: string;
  facts: string;
  footer: string;
  orderLabel: string;
  dir: "rtl" | "ltr";
}

const W = 1080;
const H = 1920;
const FONT = '"IBM Plex Sans Arabic", "Segoe UI", Tahoma, sans-serif';

function load(url: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = url;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxW: number) {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (ctx.measureText(text).width > maxW && s > 28) {
    s -= 4;
    ctx.font = `${weight} ${s}px ${FONT}`;
  }
}

export async function renderShareCard(input: ShareCardInput): Promise<Blob | null> {
  try {
    await Promise.all([document.fonts.load(`700 64px ${FONT}`), document.fonts.load(`500 40px ${FONT}`)]);
  } catch {
    /* fonts are best-effort */
  }
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.direction = input.dir;
  ctx.textAlign = "center";

  // Background: brand with a warm glow.
  ctx.fillStyle = input.brand;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 520, 40, W / 2, 520, 900);
  glow.addColorStop(0, "rgba(255,255,255,0.28)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = input.paper;
  ctx.font = `500 44px ${FONT}`;
  ctx.fillText(input.orderLabel, W / 2, 190);

  // Card
  const cx = 90;
  const cy = 260;
  const cw = W - 180;
  const ch = 1420;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.3)";
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 30;
  ctx.fillStyle = input.ink;
  roundRect(ctx, cx, cy, cw, ch, 72);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#F5B301";
  ctx.font = `700 40px ${FONT}`;
  ctx.fillText(input.eyebrow, W / 2, cy + 110);

  // Burger, drawn from the pack geometry.
  const imgs = await Promise.all(input.layers.map((l) => load(l.url)));
  const geo = stackGeometry(input.layers);
  const bw = 700;
  const unitsH = geo.maxTop - geo.minBottom;
  const s = Math.min(bw / input.canvasWidth, 760 / unitsH);
  const drawW = input.canvasWidth * s;
  const baseY = cy + 160 + unitsH * s;
  input.layers.forEach((l, i) => {
    const img = imgs[i];
    const p = geo.placements[i];
    if (!img || !p) return;
    const y = baseY - (p.bottom - geo.minBottom + l.height) * s;
    ctx.drawImage(img, (W - drawW) / 2, y, drawW, l.height * s);
  });

  ctx.fillStyle = input.paper;
  fitText(ctx, input.title, 700, 84, cw - 120);
  ctx.fillText(input.title, W / 2, cy + ch - 300);
  ctx.fillStyle = "rgba(255,248,238,0.78)";
  fitText(ctx, input.facts, 500, 42, cw - 120);
  ctx.fillText(input.facts, W / 2, cy + ch - 220);
  ctx.fillStyle = "rgba(255,248,238,0.55)";
  ctx.font = `500 36px ${FONT}`;
  ctx.fillText(input.footer, W / 2, cy + ch - 90);

  return new Promise((res) => canvas.toBlob((b) => res(b), "image/png"));
}

/** Share via the system sheet when files can be shared; otherwise download. */
export async function shareOrDownload(blob: Blob, filename: string, text: string): Promise<"shared" | "downloaded" | "cancelled"> {
  const file = new File([blob], filename, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], text });
      return "shared";
    } catch (e) {
      if ((e as DOMException)?.name === "AbortError") return "cancelled";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return "downloaded";
}
