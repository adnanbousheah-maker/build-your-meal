import type { MetadataRoute } from "next";

export const dynamic = "force-static";

/** Default install manifest; ThemeSync swaps in the restaurant's own name, colours and logo at runtime. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ابنِ وجبتك",
    short_name: "ابنِ وجبتك",
    description: "اطلب برغرك كلعبة، درّب موظفينك، وتابع مطعمك.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#FFF8EE",
    theme_color: "#C2410C",
    dir: "rtl",
    lang: "ar",
    categories: ["food", "business"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "اطلب", url: "/order/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "المطبخ", url: "/kitchen/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "التدريب", url: "/train/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "الإدارة", url: "/admin/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
