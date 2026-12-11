/**
 * When the 3D layer may start. Pages first paint with the light 2D art; the
 * 3D code (three.js, shaders, the studio) is only fetched and started once
 * the person starts using the page: the first touch, mouse move, wheel or
 * key press (or, failing that, a few seconds after load). Free of three.js.
 */
import { canUse3D, onFail3D } from "./support";

type Listener = () => void;
let booted = false;
let armed = false;
const listeners = new Set<Listener>();

function fire() {
  if (booted) return;
  booted = true;
  // Start fetching the 3D chunk right away so it's ready when React mounts it.
  void import("./Burger3D");
  listeners.forEach((l) => l());
}

// If the real WebGL context fails later, everyone goes back to 2D.
onFail3D(() => listeners.forEach((l) => l()));

function arm() {
  if (armed || typeof window === "undefined") return;
  armed = true;
  const opts = { once: true, passive: true, capture: true } as const;
  const onUser = (e: Event) => {
    if (e.isTrusted) fire();
  };
  // Not "scroll": the page scrolls its own tab strip on load.
  for (const ev of ["pointerdown", "pointermove", "touchstart", "keydown", "wheel"] as const) window.addEventListener(ev, onUser, opts);
  // Nobody touched anything: start anyway once the page has long settled.
  const idle = () => {
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    if (ric) ric(fire, { timeout: 2000 });
    else fire();
  };
  const afterLoad = () => setTimeout(idle, 8000);
  if (document.readyState === "complete") afterLoad();
  else window.addEventListener("load", afterLoad, { once: true });
}

/** For useSyncExternalStore: has the 3D layer been allowed to start? */
export function subscribeBoot(cb: Listener): () => void {
  arm();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function isBooted(): boolean {
  return booted && canUse3D();
}

/** For tests and ?debug3d: start now. */
export function bootNow() {
  fire();
}
