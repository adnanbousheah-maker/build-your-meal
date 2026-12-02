/**
 * Restaurant photo → burger layer image, all in the browser: decode, trim
 * transparent edges, scale to 2× the pack width, encode small (WebP, PNG
 * fallback) and measure the per-row opaque coverage for default geometry.
 */

export interface ProcessedPhoto {
  url: string;
  /** Pixel size of the encoded image. */
  width: number;
  height: number;
  /** Per-row share of opaque pixels, top → bottom (for photoGeometry). */
  coverage: number[];
  /** True when the image has real transparency (a cut-out). */
  hasAlpha: boolean;
  bytes: number;
}

const MAX_SOURCE = 2400;

async function decode(file: Blob): Promise<CanvasImageSource & { width: number; height: number }> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      /* fall back to <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return Object.assign(img, { width: img.naturalWidth, height: img.naturalHeight });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("canvas");
  ctx.imageSmoothingQuality = "high";
  return { c, ctx };
}

const bytesOf = (dataUrl: string) => Math.round(((dataUrl.length - dataUrl.indexOf(",") - 1) * 3) / 4);

function encode(c: HTMLCanvasElement, quality: number): string {
  const webp = c.toDataURL("image/webp", quality);
  // Browsers without WebP encoding return PNG for an unknown type.
  return webp.startsWith("data:image/webp") ? webp : c.toDataURL("image/png");
}

/**
 * @param targetWidth pixel width of the layer image (2× the pack canvas width)
 * @param maxBytes keep the data URL small enough for browser storage
 */
export async function processPhoto(file: Blob, targetWidth = 800, maxBytes = 300_000): Promise<ProcessedPhoto> {
  const src = await decode(file);
  const fit = Math.min(1, MAX_SOURCE / Math.max(src.width, src.height));
  const { c: full, ctx: fctx } = canvas(src.width * fit, src.height * fit);
  fctx.drawImage(src, 0, 0, full.width, full.height);
  const data = fctx.getImageData(0, 0, full.width, full.height).data;

  // Trim fully transparent edges; note whether there is real transparency.
  let minX = full.width;
  let minY = full.height;
  let maxX = -1;
  let maxY = -1;
  let transparent = 0;
  for (let y = 0; y < full.height; y++) {
    for (let x = 0; x < full.width; x++) {
      const a = data[(y * full.width + x) * 4 + 3]!;
      if (a < 250) transparent++;
      if (a > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) throw new Error("empty image");
  const hasAlpha = transparent > full.width * full.height * 0.02;
  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;

  let width = targetWidth;
  let quality = 0.85;
  for (let attempt = 0; attempt < 8; attempt++) {
    const height = Math.max(1, Math.round((cropH * width) / cropW));
    const { c, ctx } = canvas(width, height);
    ctx.drawImage(full, minX, minY, cropW, cropH, 0, 0, c.width, c.height);
    const url = encode(c, quality);
    const bytes = bytesOf(url);
    if (bytes <= maxBytes || attempt === 7) {
      const px = ctx.getImageData(0, 0, c.width, c.height).data;
      const coverage: number[] = [];
      for (let y = 0; y < c.height; y++) {
        let n = 0;
        for (let x = 0; x < c.width; x++) if (px[(y * c.width + x) * 4 + 3]! > 128) n++;
        coverage.push(n / c.width);
      }
      return { url, width: c.width, height: c.height, coverage, hasAlpha, bytes };
    }
    // Too big: lower quality first, then size.
    if (quality > 0.66) quality -= 0.1;
    else width = Math.max(320, Math.round(width * 0.82));
  }
  throw new Error("encode");
}
