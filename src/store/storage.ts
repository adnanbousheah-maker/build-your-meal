/**
 * Persistent storage for the demo store: IndexedDB (room for uploaded photos
 * and two weeks of orders, unlike localStorage's ~5 MB), with a localStorage
 * fallback. Writes are throttled and flushed when the page is hidden.
 */
import { del, get, set } from "idb-keyval";
import type { StateStorage } from "zustand/middleware";

const hasIDB = () => typeof indexedDB !== "undefined";
const hasLS = () => {
  try {
    return typeof localStorage !== "undefined";
  } catch {
    return false;
  }
};

const pending = new Map<string, string>();
let timer: ReturnType<typeof setTimeout> | null = null;

async function writeNow(name: string, value: string) {
  try {
    if (hasIDB()) {
      await set(name, value);
      return;
    }
  } catch {
    /* fall through to localStorage */
  }
  if (hasLS()) localStorage.setItem(name, value);
}

export function flushStorage(): Promise<void> {
  if (timer) clearTimeout(timer);
  timer = null;
  const entries = [...pending.entries()];
  pending.clear();
  return Promise.all(entries.map(([k, v]) => writeNow(k, v))).then(() => undefined);
}

if (typeof window !== "undefined") {
  const flush = () => void flushStorage();
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
}

export const demoStorage: StateStorage = {
  async getItem(name) {
    if (pending.has(name)) return pending.get(name) ?? null;
    try {
      if (hasIDB()) {
        const v = await get<string>(name);
        if (v !== undefined) return v;
      }
    } catch {
      /* fall back */
    }
    return hasLS() ? localStorage.getItem(name) : null;
  },
  // Leading + trailing: the first change is written at once (so a reload right
  // after switching language keeps it); bursts (typing) are coalesced.
  setItem(name, value) {
    if (!timer) {
      void writeNow(name, value);
      timer = setTimeout(() => {
        timer = null;
        void flushStorage();
      }, 250);
      return;
    }
    pending.set(name, value);
  },
  async removeItem(name) {
    pending.delete(name);
    try {
      if (hasIDB()) await del(name);
    } catch {
      /* ignore */
    }
    if (hasLS()) localStorage.removeItem(name);
  },
};
