#!/usr/bin/env node
/**
 * Renders every 3D ingredient and every seed preset burger once and saves them
 * to public/3d/ (<key>.webp, preset-<key>.webp), so option cards and the menu
 * show the 3D look without drawing anything at page load. Preset images are
 * listed in src/components/burger3d/preset-shots.json by their layers.
 *
 * Run after changing src/components/burger3d/ingredients.ts:
 *   pnpm build && pnpm start            (serves out/ on :3000)
 *   CHROME=/path/to/chrome pnpm thumbs:3d
 *
 * Needs a Chrome/Chromium with WebGL (a GPU, or SwiftShader via the flags below).
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import puppeteer from "puppeteer-core";

const base = process.env.URL ?? "http://localhost:3000";
const chrome = process.env.CHROME;
if (!chrome) {
  console.error("Set CHROME to a Chrome or Chromium binary.");
  process.exit(1);
}
const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  protocolTimeout: 900000,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox"],
});
const page = await browser.newPage();
// Not "networkidle": rendering on SwiftShader keeps the page busy for a minute
// or more, so wait for the page itself, then for the images below.
await page.goto(`${base}/?thumbs3d&hq3d&nosw`, { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForFunction("window.__thumbs3d", { timeout: 600000, polling: 500 });
const thumbs = await page.evaluate("window.__thumbs3d");
await browser.close();

const dir = join(process.cwd(), "public", "3d");
await mkdir(dir, { recursive: true });
let n = 0;
const presets = {};
for (const [key, { url, aspect, layers }] of Object.entries(thumbs)) {
  const m = /^data:image\/(webp|png);base64,(.+)$/.exec(url);
  if (!m) {
    console.warn("no image for", key);
    continue;
  }
  if (m[1] !== "webp") console.warn(key, "came back as", m[1], "(browser can't encode WebP)");
  await writeFile(join(dir, `${key}.webp`), Buffer.from(m[2], "base64"));
  if (layers) presets[layers.join("|")] = { url: `/3d/${key}.webp`, aspect: Math.round(aspect * 1000) / 1000 };
  n++;
}
await writeFile(join(process.cwd(), "src", "components", "burger3d", "preset-shots.json"), JSON.stringify(presets, null, 2) + "\n");
console.log(`wrote ${n} images to public/3d/ (${Object.keys(presets).length} preset burgers)`);
