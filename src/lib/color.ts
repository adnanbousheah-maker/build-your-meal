/** Small colour helpers so any brand colour the owner picks stays readable. */

export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  return "#" + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
}

function channel(c: number) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

export function mix(a: string, b: string, t: number): string {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
}

/** Darken `color` toward `toward` until it reaches `min` contrast on `bg`. */
export function readableOn(color: string, bg: string, min = 4.5, toward = "#000000"): string {
  let c = color;
  for (let i = 1; i <= 20 && contrast(c, bg) < min; i++) c = mix(color, toward, i * 0.05);
  return c;
}

/** Text colour to put on top of a filled brand surface. */
export function onColor(bg: string, light = "#FFFFFF", dark = "#2A1A12"): string {
  return contrast(light, bg) >= 3 ? light : dark;
}

export interface ThemeVars {
  "--brand": string;
  "--brand-ink": string;
  "--brand-text": string;
  "--brand-strong": string;
  "--ink": string;
  "--paper": string;
}

export function themeVars(theme: { primary: string; ink: string; paper: string }): ThemeVars {
  return {
    "--brand": theme.primary,
    "--brand-ink": onColor(theme.primary, "#FFFFFF", theme.ink),
    "--brand-text": readableOn(theme.primary, theme.paper, 4.5, theme.ink),
    "--brand-strong": mix(theme.primary, "#000000", 0.18),
    "--ink": theme.ink,
    "--paper": theme.paper,
  };
}

/** Brand colour presets offered in the brand editor. */
export const BRAND_SWATCHES = [
  "#C2410C",
  "#B91C1C",
  "#BE123C",
  "#A21CAF",
  "#6D28D9",
  "#1D4ED8",
  "#0E7490",
  "#047857",
  "#4D7C0F",
  "#A16207",
  "#78350F",
  "#1F2937",
];
