"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useT } from "@/i18n";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** Wider panel on tablets/desktop. */
  wide?: boolean;
}

/**
 * Bottom sheet on phones (swipe the handle down to close), centred dialog on
 * larger screens. It stays in the DOM (inert while closed) so enter/exit are
 * plain CSS transitions on transform/opacity — no mount timing to get wrong.
 */
export function Sheet({ open, onClose, title, children, footer, wide }: SheetProps) {
  const { t } = useT();
  const [drag, setDrag] = useState(0);
  const startY = useRef<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  // Mounted already open (e.g. created on first use): wait one frame so it slides in.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setArmed(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const shown = open && armed;
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!shown) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.({ preventScroll: true });
    };
  }, [shown]);

  if (typeof document === "undefined") return null;

  const onPointerDown = (e: React.PointerEvent) => {
    startY.current = e.clientY;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (startY.current === null) return;
    setDrag(Math.max(0, e.clientY - startY.current));
  };
  const onPointerUp = () => {
    if (startY.current === null) return;
    startY.current = null;
    if (drag > 90) onClose();
    setDrag(0);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6"
      inert={!shown}
      aria-hidden={!shown}
      style={{
        visibility: shown ? "visible" : "hidden",
        pointerEvents: shown ? "auto" : "none",
        transition: shown ? "visibility 0s" : "visibility 0s linear 320ms",
      }}
    >
      <div
        className="absolute inset-0 bg-ink/45 transition-opacity duration-300"
        style={{ opacity: shown ? 1 : 0 }}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={`relative flex max-h-[92dvh] w-full flex-col rounded-t-[28px] bg-paper text-ink shadow-2xl outline-none sm:rounded-[28px] ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"}`}
        style={{
          transform: shown ? `translateY(${drag}px)` : "translateY(105%)",
          transition: drag ? "none" : "transform 320ms cubic-bezier(.16,1,.3,1)",
        }}
      >
        <div
          className="flex shrink-0 cursor-grab touch-none items-center gap-3 px-5 pb-2 pt-3 sm:cursor-default"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <span className="absolute inset-x-0 top-2 mx-auto h-1.5 w-11 rounded-full bg-ink/15 sm:hidden" aria-hidden="true" />
          <h2 id={titleId} className="mt-3 flex-1 text-xl font-bold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label={t("common.close")}
            className="mt-3 grid size-11 place-items-center rounded-full bg-ink/5 active:scale-95"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5">{children}</div>
        {footer ? (
          <div className="shrink-0 border-t border-ink/10 px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-3">{footer}</div>
        ) : (
          <div className="h-[env(safe-area-inset-bottom)] shrink-0" />
        )}
      </div>
    </div>,
    document.body,
  );
}
