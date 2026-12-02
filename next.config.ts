import type { NextConfig } from "next";

/**
 * The demo is a fully static app (no server): every page is exported to
 * plain HTML/JS in `out/`. That keeps it free to host on Vercel's CDN and lets
 * the very same build be wrapped later as an iOS/Android app (e.g. Capacitor).
 */
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
