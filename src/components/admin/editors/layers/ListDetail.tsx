"use client";

import type { ReactNode } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { useT } from "@/i18n";

export interface ListItem {
  key: string;
  title: string;
  subtitle?: ReactNode;
  thumb?: ReactNode;
  tag?: ReactNode;
}

/**
 * List + editor. Phones: the list, then the editor full-width with a back
 * button. Desktop: both side by side.
 */
export function ListDetail({
  hint,
  items,
  selected,
  onSelect,
  onAdd,
  addLabel,
  children,
}: {
  hint?: ReactNode;
  items: ListItem[];
  selected: string | null;
  onSelect: (key: string | null) => void;
  onAdd?: () => void;
  addLabel?: string;
  children: ReactNode;
}) {
  const { t } = useT();
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[300px_1fr]">
      <div className={`flex flex-col gap-2.5 ${selected ? "hidden lg:flex" : ""}`}>
        {hint && <p className="text-sm text-muted">{hint}</p>}
        <ul className="flex flex-col gap-2">
          {items.map((it) => (
            <li key={it.key}>
              <button
                type="button"
                onClick={() => onSelect(it.key)}
                aria-current={selected === it.key ? "true" : undefined}
                className={`flex w-full items-center gap-3 rounded-[18px] bg-white p-2.5 text-start shadow-[0_3px_10px_rgb(42_26_18/0.05)] active:scale-[.99] ${
                  selected === it.key ? "ring-2 ring-brand" : "ring-1 ring-line"
                }`}
              >
                {it.thumb && <span className="grid h-14 w-16 shrink-0 place-items-center rounded-xl bg-brand-soft">{it.thumb}</span>}
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <b className="truncate">{it.title}</b>
                    {it.tag}
                  </span>
                  {it.subtitle && <span className="block truncate text-xs text-muted">{it.subtitle}</span>}
                </span>
                <ChevronRight size={18} className="shrink-0 text-muted rtl:rotate-180" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        {onAdd && (
          <button
            type="button"
            onClick={onAdd}
            className="flex h-12 items-center justify-center gap-2 rounded-full border-2 border-dashed border-ink/20 text-sm font-bold"
          >
            <Plus size={16} aria-hidden="true" />
            {addLabel}
          </button>
        )}
      </div>

      <div className={`min-w-0 ${selected ? "" : "hidden lg:block"}`}>
        {selected && (
          <button type="button" onClick={() => onSelect(null)} className="mb-2 flex h-10 items-center gap-1 text-sm font-bold text-brand-text lg:hidden">
            <ChevronRight size={16} className="rotate-180 rtl:rotate-0" aria-hidden="true" />
            {t("editorsB.back")}
          </button>
        )}
        {children}
      </div>
    </div>
  );
}

/** Save / undo row with an "unsaved" note. */
export function SaveRow({
  dirty,
  canSave,
  onSave,
  onReset,
  extra,
}: {
  dirty: boolean;
  canSave: boolean;
  onSave: () => void;
  onReset: () => void;
  extra?: ReactNode;
}) {
  const { t } = useT();
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
      <button type="button" onClick={onSave} disabled={!dirty || !canSave} className="btn-primary h-11 px-6 text-[15px] disabled:opacity-40">
        {t("editorsB.save")}
      </button>
      <button type="button" onClick={onReset} disabled={!dirty} className="btn-ghost h-11 disabled:opacity-40">
        {t("editorsB.cancel")}
      </button>
      {dirty && <span className="text-xs font-bold text-gold">{t("editorsB.unsaved")}</span>}
      <span className="ms-auto">{extra}</span>
    </div>
  );
}
