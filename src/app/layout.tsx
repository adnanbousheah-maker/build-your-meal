import type { Metadata, Viewport } from "next";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";
import "../../animations/animations.css";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";
import { BOOT_SCRIPT } from "@/lib/boot";
import seed from "../../data/seed/demo-restaurant.json";

export const metadata: Metadata = {
  title: "ابنِ وجبتك",
  description: "Build-your-meal demo: ordering as a game, staff training and a live dashboard.",
  applicationName: "ابنِ وجبتك",
  appleWebApp: { capable: true, title: "ابنِ وجبتك", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFF8EE",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        {/* Sets language, direction and brand colours before the first paint. */}
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
        {/* The menu art manifest is needed by every screen: start it early. */}
        <link rel="preload" href={`/packs/${seed.restaurant.asset_pack}/manifest.json`} as="fetch" crossOrigin="anonymous" />
      </head>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
