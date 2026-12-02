/**
 * A tiny copy of locale + theme kept in localStorage so the very first paint
 * (before the store loads from IndexedDB) already has the right direction and
 * brand colour. Read by the inline script in the root layout.
 */
import { themeVars } from "./color";
import type { Locale } from "@/engine/types";

export const BOOT_KEY = "byo-boot";

export interface BootInfo {
  l: Locale;
  v: Record<string, string>;
}

export function saveBoot(locale: Locale, theme: { primary: string; ink: string; paper: string }) {
  try {
    const info: BootInfo = { l: locale, v: { ...themeVars(theme) } };
    localStorage.setItem(BOOT_KEY, JSON.stringify(info));
  } catch {
    /* private mode: ignore */
  }
}

/** Inline, dependency-free script run in <head> before first paint. */
export const BOOT_SCRIPT = `(function(){try{var b=JSON.parse(localStorage.getItem(${JSON.stringify(
  BOOT_KEY,
)})||"null");if(!b)return;var d=document.documentElement;d.lang=b.l;d.dir=b.l==="ar"?"rtl":"ltr";for(var k in b.v)d.style.setProperty(k,b.v[k]);}catch(e){}})();`;
