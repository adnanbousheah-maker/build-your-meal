/**
 * Can this browser draw the 3D burger? Kept free of three.js so pages can
 * decide before the 3D code is downloaded.
 */

/** The user asked for the flat 2D look (?flat=1, or saved in this browser). */
export function wantsFlat(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location.search).has("flat") || window.localStorage.getItem("byo:flat") === "1";
  } catch {
    return false;
  }
}

/** A phone-class device: draw with a cheaper studio (no reflections bake, small shadows). */
export function isLowPower(): boolean {
  if (typeof window === "undefined") return false;
  if (new URLSearchParams(window.location.search).has("hq3d")) return false;
  const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  const small = Math.min(window.screen?.width ?? 1024, window.screen?.height ?? 1024) < 600;
  const cores = navigator.hardwareConcurrency || 4;
  return coarse || small || cores <= 4;
}

/**
 * WebGL exists and isn't switched off (?flat=1). No test context is created
 * here: making one costs as much as the real thing. If the real renderer then
 * fails, `fail3D()` switches the page back to 2D.
 */
let webgl: boolean | null = null;
/** Why 3D is on or off (shown with ?debug3d). */
export let why3D = "";
const failListeners = new Set<() => void>();
export function canUse3D(): boolean {
  if (typeof window === "undefined") return false;
  if (webgl !== null) return webgl;
  if (wantsFlat()) {
    why3D = "flat";
    return (webgl = false);
  }
  webgl = typeof window.WebGLRenderingContext !== "undefined";
  why3D = webgl ? "webgl" : "no-webgl";
  return webgl;
}

/** The real WebGL context couldn't be made: draw in 2D from now on. */
export function fail3D(reason: unknown) {
  if (webgl === false) return;
  webgl = false;
  why3D = "error: " + String(reason);
  failListeners.forEach((l) => l());
}

export function onFail3D(cb: () => void): () => void {
  failListeners.add(cb);
  return () => failListeners.delete(cb);
}
