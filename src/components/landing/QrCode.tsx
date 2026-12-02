"use client";

import { useMemo } from "react";
import { encode } from "uqr";

/** Crisp SVG QR code (one path). High error correction leaves room for a logo. */
export function QrCode({ value, size = 168, className = "" }: { value: string; size?: number; className?: string }) {
  const { d, n } = useMemo(() => {
    const qr = encode(value, { ecc: "H", border: 1 });
    let path = "";
    qr.data.forEach((row, y) =>
      row.forEach((on, x) => {
        if (on) path += `M${x},${y}h1v1h-1z`;
      }),
    );
    return { d: path, n: qr.size };
  }, [value]);

  return (
    <svg
      viewBox={`0 0 ${n} ${n}`}
      width={size}
      height={size}
      className={className}
      shapeRendering="crispEdges"
      role="img"
      aria-label={value}
    >
      <rect width={n} height={n} fill="#fff" />
      <path d={d} fill="var(--ink)" />
    </svg>
  );
}
