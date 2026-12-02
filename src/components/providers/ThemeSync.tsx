"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useDemo } from "@/store/demo";
import { themeVars } from "@/lib/color";
import { saveBoot } from "@/lib/boot";
import { dirOf, translate } from "@/i18n";
import { pick } from "@/engine/i18n";

/** Applies brand colours, language/direction and fast mode to <html>, live. */
export function ThemeSync() {
  const locale = useDemo((s) => s.prefs.locale);
  const fastMode = useDemo((s) => s.prefs.fastMode);
  const theme = useDemo((s) => s.data.restaurant.theme);
  const name = useDemo((s) => s.data.restaurant.name);
  const logo = useDemo((s) => s.data.restaurant.logo);
  // Next re-renders <head> metadata on navigation; re-apply ours after it.
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(themeVars(theme))) root.style.setProperty(k, v);
    root.lang = locale;
    root.dir = dirOf(locale);
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.content = theme.paper;
    saveBoot(locale, theme);
  }, [locale, theme]);

  useEffect(() => {
    document.documentElement.classList.toggle("fast", fastMode);
  }, [fastMode]);

  useEffect(() => {
    document.title = `${pick(name, locale)} · ${translate(locale, "app.product")}`;
  }, [name, locale]);

  // "Add to home screen" uses the restaurant's own name, colour and logo.
  useEffect(() => {
    const title = pick(name, locale);
    const setLink = (rel: string, href: string) => {
      let el = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
      if (!el) {
        el = document.createElement("link");
        el.rel = rel;
        document.head.appendChild(el);
      }
      el.href = href;
    };
    let appTitle = document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]');
    if (!appTitle) {
      appTitle = document.createElement("meta");
      appTitle.name = "apple-mobile-web-app-title";
      document.head.appendChild(appTitle);
    }
    appTitle.content = title;
    if (logo) setLink("apple-touch-icon", logo);
    const origin = window.location.origin;
    const icons = logo
      ? [{ src: logo, sizes: "512x512", type: "image/png", purpose: "any" }]
      : [
          { src: `${origin}/icons/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
          { src: `${origin}/icons/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
          { src: `${origin}/icons/maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
        ];
    const manifest = {
      id: "/",
      name: title,
      short_name: title.slice(0, 12),
      start_url: `${origin}/`,
      scope: `${origin}/`,
      display: "standalone",
      background_color: theme.paper,
      theme_color: theme.primary,
      dir: dirOf(locale),
      lang: locale,
      icons,
    };
    setLink("manifest", `data:application/manifest+json,${encodeURIComponent(JSON.stringify(manifest))}`);
  }, [name, locale, logo, theme, pathname]);

  return null;
}
