"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useT } from "@/i18n";
import { clampGeometry } from "@/engine/menuEdit";
import type { AssetOverride } from "@/engine/pack";

type LineKey = "rest" | "next";

/**
 * Two draggable lines over the layer image (pack units): red = where the layer
 * rests on the one below (`base`), green = where the next layer rests on it
 * (`base - stack_height`). Arrow keys move the focused line (Shift = ×5).
 */
export function GeometryEditor({
  value,
  canvasWidth,
  onChange,
}: {
  value: Required<Pick<AssetOverride, "url" | "height" | "base" | "stack_height">>;
  canvasWidth: number;
  onChange: (g: { base: number; stack_height: number }) => void;
}) {
  const { t, num } = useT();
  const box = useRef<HTMLDivElement>(null);
  // A ref, not state: pointermove can arrive before React re-renders.
  const drag = useRef<LineKey | null>(null);
  const [active, setActive] = useState<LineKey | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState(300);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setAvail(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Fit the width; thin layers (sauces, cheese) are stretched vertically (up
  // to 2×) so the two lines stay far enough apart to grab with a finger.
  const kx = Math.min(1.2, Math.max(0.4, avail / canvasWidth));
  const k = Math.max(kx, Math.min(kx * 2, 120 / Math.max(1, value.height)));
  const w = canvasWidth * kx;
  const h = value.height * k;
  const restY = value.base * k;
  const nextY = (value.base - value.stack_height) * k;

  const setLine = (line: LineKey, units: number) => {
    if (line === "rest") onChange(clampGeometry(value.height, units, value.stack_height + (units - value.base)));
    else onChange(clampGeometry(value.height, value.base, value.base - units));
  };

  const yToUnits = (clientY: number) => {
    const r = box.current?.getBoundingClientRect();
    return r ? (clientY - r.top) / k : 0;
  };

  const onDown = (line: LineKey) => (e: PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    drag.current = line;
    setActive(line);
  };
  const onMove = (line: LineKey) => (e: PointerEvent) => {
    if (drag.current !== line) return;
    setLine(line, yToUnits(e.clientY));
  };
  const end = () => {
    drag.current = null;
    setActive(null);
  };
  const onKey = (line: LineKey) => (e: KeyboardEvent) => {
    const step = e.shiftKey ? 5 : 1;
    const cur = line === "rest" ? value.base : value.base - value.stack_height;
    if (e.key === "ArrowUp") setLine(line, cur - step);
    else if (e.key === "ArrowDown") setLine(line, cur + step);
    else return;
    e.preventDefault();
  };

  const handle = (line: LineKey, y: number, color: string, label: string, now: number) => (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={Math.round(value.height)}
      aria-valuenow={Math.round(now)}
      onPointerDown={onDown(line)}
      onPointerMove={onMove(line)}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={onKey(line)}
      className={`absolute inset-x-0 z-10 -my-[14px] flex h-7 cursor-ns-resize touch-none items-center outline-none focus-visible:[&>i]:h-1 ${
        active === line ? "[&>i]:h-1" : ""
      }`}
      style={{ top: y }}
    >
      <i className="block h-0.5 w-full" style={{ background: color }} aria-hidden="true" />
      <span
        className={`absolute rounded-full px-2 py-0.5 text-[11px] font-bold text-white shadow ${line === "rest" ? "end-1" : "start-1"}`}
        style={{ background: color }}
        aria-hidden="true"
      >
        {label} · {num(Math.round(now))}
      </span>
    </div>
  );

  return (
    <div ref={wrap} className="rounded-2xl bg-[repeating-conic-gradient(#f1ece6_0%_25%,#fff_0%_50%)] bg-[length:16px_16px] px-3 py-5">
      <div ref={box} className="relative mx-auto select-none" style={{ width: w, height: h }} dir="ltr">
        {/* eslint-disable-next-line @next/next/no-img-element -- data URL or pack art */}
        <img src={value.url} alt="" draggable={false} className="pointer-events-none absolute inset-0 size-full" />
        {handle("next", nextY, "#16A34A", t("editorsA.nextLine"), value.base - value.stack_height)}
        {handle("rest", restY, "#DC2626", t("editorsA.restLine"), value.base)}
      </div>
    </div>
  );
}
