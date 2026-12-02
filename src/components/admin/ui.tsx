"use client";

/**
 * Shared building blocks for the admin editors, so every editor looks and
 * behaves the same: panels, bilingual fields (Arabic + English side by side),
 * money in minor units, numbers, selects and a two-tap delete.
 */
import { useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import type { I18nText } from "@/engine/types";

export function Panel({ title, hint, actions, children, className = "" }: { title?: ReactNode; hint?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[20px] bg-white p-4 shadow-[0_4px_14px_rgb(42_26_18/0.05)] sm:p-5 ${className}`}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            {title && <h2 className="text-base font-bold">{title}</h2>}
            {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
          </div>
          {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return <span className="label">{children}</span>;
}

/** Arabic + English text side by side (Arabic input is RTL, English LTR). */
export function BiField({
  label,
  value,
  onChange,
  maxLength = 60,
  multiline = false,
}: {
  label: string;
  value: I18nText;
  onChange: (v: I18nText) => void;
  maxLength?: number;
  multiline?: boolean;
}) {
  const Input = multiline ? "textarea" : "input";
  const cls = `field ${multiline ? "h-auto min-h-20 py-2.5 leading-relaxed" : ""}`;
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          dir="rtl"
          lang="ar"
          aria-label={`${label} (ع)`}
          className={cls}
          value={value.ar}
          maxLength={maxLength}
          placeholder="عربي"
          onChange={(e) => onChange({ ...value, ar: e.target.value })}
        />
        <Input
          dir="ltr"
          lang="en"
          aria-label={`${label} (EN)`}
          className={cls}
          value={value.en}
          maxLength={maxLength}
          placeholder="English"
          onChange={(e) => onChange({ ...value, en: e.target.value })}
        />
      </div>
    </div>
  );
}

/** Money input: shows major units, stores integer minor units (JOD: 1.250 → 1250). */
export function MoneyField({ label, value, onChange, min = 0 }: { label: string; value: number; onChange: (minor: number) => void; min?: number }) {
  const minor = useDemo((s) => s.data.restaurant.currency_minor_units);
  const currency = useDemo((s) => s.data.restaurant.currency);
  const factor = 10 ** minor;
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? (value / factor).toFixed(minor);
  const commit = (raw: string) => {
    const n = Number(raw.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[٫,]/g, "."));
    if (Number.isFinite(n)) onChange(Math.max(min, Math.round(n * factor)));
    setText(null);
  };
  return (
    <label className="block">
      <FieldLabel>{label}</FieldLabel>
      {/* Numbers read left to right in both languages (the currency stays on the right). */}
      <div className="relative" dir="ltr">
        <input
          className="field pe-14 tabular-nums"
          dir="ltr"
          inputMode="decimal"
          value={shown}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && commit((e.target as HTMLInputElement).value)}
        />
        <span className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-sm text-muted">{currency}</span>
      </div>
    </label>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = 99,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
}) {
  const { num } = useT();
  const set = (n: number) => onChange(Math.max(min, Math.min(max, n)));
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <div className="flex h-12 items-center justify-between rounded-2xl border-[1.5px] border-ink/12 bg-white px-1.5">
        <button type="button" onClick={() => set(value - 1)} disabled={value <= min} className="grid size-9 place-items-center rounded-xl text-lg font-bold disabled:opacity-30" aria-label="−">
          −
        </button>
        <b className="tabular-nums">{num(value)}</b>
        <button type="button" onClick={() => set(value + 1)} disabled={value >= max} className="grid size-9 place-items-center rounded-xl text-lg font-bold disabled:opacity-30" aria-label="+">
          +
        </button>
      </div>
    </div>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <label className="block">
      <FieldLabel>{label}</FieldLabel>
      <select className="field appearance-none" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Delete that needs a second tap (no accidental deletes, no modal). */
export function DeleteButton({ onConfirm, label }: { onConfirm: () => void; label: string }) {
  const { t } = useT();
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      onBlur={() => setArmed(false)}
      className={`inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold ${armed ? "bg-bad text-white" : "bg-bad/10 text-bad"}`}
    >
      <Trash2 size={15} aria-hidden="true" />
      {armed ? `${t("common.remove")}?` : label}
    </button>
  );
}

/** Applies an update through the validated store action and reports errors. */
export function useUpdate() {
  const updateData = useDemo((s) => s.updateData);
  return updateData;
}
