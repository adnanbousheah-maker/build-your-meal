"use client";

import { useDemo } from "@/store/demo";

/** The restaurant's logo (uploaded) or the default burger mark on brand colour. */
export function BrandMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  const logo = useDemo((s) => s.data.restaurant.logo);
  const radius = Math.round(size * 0.3);
  if (logo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- data URL from the brand editor
      <img
        src={logo}
        alt=""
        width={size}
        height={size}
        className={`shrink-0 bg-white object-cover ${className}`}
        style={{ width: size, height: size, borderRadius: radius }}
      />
    );
  }
  return (
    <div
      className={`grid shrink-0 place-items-center bg-brand ${className}`}
      style={{ width: size, height: size, borderRadius: radius }}
      aria-hidden="true"
    >
      <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" fill="none" stroke="var(--brand-ink)" strokeWidth="2" strokeLinecap="round">
        <path d="M4 11a8 6 0 0 1 16 0z" />
        <path d="M3 14h18" />
        <path d="M4 17h16a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" />
      </svg>
    </div>
  );
}
