"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRight, ShoppingBag } from "lucide-react";
import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { cartCount, useCart } from "@/store/cart";
import { assetSrcSet, assetUrl } from "@/engine/pack";
import { useWant3D } from "@/components/burger3d/use3D";
import { thumbUrl } from "@/components/burger3d/keys";
import { usePack } from "@/lib/packs";
import { BrandMark } from "@/components/ui/BrandMark";
import { LangToggle } from "@/components/ui/LangToggle";

/** Phone-first column for customer screens (centred on wide screens). */
export function CustomerShell({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className="min-h-dvh bg-paper">
      <div className={`relative mx-auto flex min-h-dvh w-full max-w-md flex-col pt-[calc(var(--safe-top)+12px)] ${className}`}>
        {children}
      </div>
    </div>
  );
}

/** Lifts toasts above a page's bottom bar while the page is shown. */
export function useToastOffset(px: number) {
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--toast-offset", `${px}px`);
    return () => {
      root.style.removeProperty("--toast-offset");
    };
  }, [px]);
}

export function CartButton({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const { t, num } = useT();
  const n = useCart((s) => cartCount(s.items));
  const [bump, setBump] = useState(false);
  const prev = useRef(n);
  useEffect(() => {
    if (n > prev.current) {
      setBump(true);
      const id = setTimeout(() => setBump(false), 400);
      prev.current = n;
      return () => clearTimeout(id);
    }
    prev.current = n;
  }, [n]);
  return (
    <Link
      href="/order/cart/"
      aria-label={`${t("order.cart")}${n ? ` · ${num(n)}` : ""}`}
      data-cart-target
      className={`relative grid size-11 shrink-0 place-items-center rounded-full active:scale-95 ${
        tone === "dark" ? "bg-ink text-paper" : "bg-white text-ink ring-1 ring-line"
      } ${bump ? "byo-bump" : ""}`}
    >
      <ShoppingBag size={20} aria-hidden="true" />
      {n > 0 && (
        <span className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-bold text-brand-ink">
          {num(n)}
        </span>
      )}
    </Link>
  );
}

export function CustomerHeader() {
  const { pick } = useT();
  const r = useDemo((s) => s.data.restaurant);
  return (
    <header className="flex items-center gap-3 px-4 pb-2">
      <Link href="/" aria-label={pick(r.name)} className="shrink-0">
        <BrandMark size={42} />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="truncate text-lg font-bold leading-tight">{pick(r.name)}</div>
        <div className="truncate text-xs text-muted">{pick(r.tagline)}</div>
      </div>
      <LangToggle />
      <CartButton />
    </header>
  );
}

export function BackButton({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-ink shadow-[0_2px_8px_rgb(42_26_18/0.08)] active:scale-95"
    >
      {/* "Back" points to the start side: right in Arabic, left in English. */}
      <ChevronRight size={20} className="rotate-180 rtl:rotate-0" aria-hidden="true" />
    </Link>
  );
}

/**
 * An ingredient's picture (bun shows its top): the 3D render made ahead of
 * time (public/3d/*.webp), or the pack art when the 3D look is off, the
 * restaurant uploaded its own photo, or the render is missing.
 */
export function IngredientArt({ asset, className = "", alt = "" }: { asset: string | undefined; className?: string; alt?: string; px?: number }) {
  const pack = usePack();
  const overrides = useDemo((s) => s.assetOverrides);
  const want3D = useWant3D([asset]);
  const [broken, setBroken] = useState(false);
  const url = pack && asset ? assetUrl(pack, asset, overrides) : null;
  const srcSet = pack && asset ? assetSrcSet(pack, asset, overrides) : undefined;
  if (want3D && asset && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- pre-rendered 3D art
      <img
        src={thumbUrl(asset)}
        alt={alt}
        draggable={false}
        decoding="async"
        loading="lazy"
        onError={() => setBroken(true)}
        className={`object-contain ${className}`}
      />
    );
  }
  if (!url || want3D === null) return <span className={className} aria-hidden="true" />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- pack art
    <img
      src={url}
      srcSet={srcSet}
      sizes={srcSet ? "120px" : undefined}
      alt={alt}
      draggable={false}
      decoding="async"
      loading="lazy"
      className={`object-contain ${className}`}
    />
  );
}

/** A number that ticks when it changes (money, counts). */
export function Ticker({ value, children }: { value: number; children: ReactNode }) {
  return (
    <span key={value} className="byo-tick inline-block">
      {children}
    </span>
  );
}
