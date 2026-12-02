"use client";

interface Props {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
}

/** iOS-style switch row, 44px+ target. */
export function Toggle({ checked, onChange, label, hint }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white px-4 py-2 text-start active:bg-ink/5"
    >
      <span className="flex-1">
        <span className="block font-bold">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <span
        className={`relative h-8 w-13 shrink-0 rounded-full transition-colors ${checked ? "bg-brand" : "bg-ink/20"}`}
        aria-hidden="true"
      >
        <span
          className="absolute top-1 size-6 rounded-full bg-white shadow transition-[inset-inline-start] duration-200"
          style={{ insetInlineStart: checked ? "calc(100% - 1.75rem)" : "0.25rem" }}
        />
      </span>
    </button>
  );
}
