"use client";

import { useUi } from "@/lib/ui";

export function Toaster() {
  const toasts = useUi((s) => s.toasts);
  const dismiss = useUi((s) => s.dismissToast);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[70] flex flex-col items-center gap-2 px-4 pb-[calc(env(safe-area-inset-bottom)+var(--toast-offset,16px))]" aria-live="polite">
      {toasts.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => dismiss(t.id)}
          className="byo-toast pointer-events-auto flex min-h-12 max-w-md items-center gap-2 rounded-2xl bg-ink px-4 py-3 text-start text-sm font-bold text-paper shadow-xl"
        >
          <span
            className={`size-2.5 shrink-0 rounded-full ${t.tone === "bad" ? "bg-bad" : t.tone === "info" ? "bg-gold" : "bg-ok"}`}
            aria-hidden="true"
          />
          {t.text}
        </button>
      ))}
    </div>
  );
}
