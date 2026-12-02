"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Check, ChevronDown } from "lucide-react";
import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useUi } from "@/lib/ui";
import type { Builder, BuilderStep, RestaurantData } from "@/engine/types";
import { isSingleChoice, moveStep, setCountMax, setStepDefaults, setStepRule, updateStep } from "@/engine/menuEdit";
import { BiField, NumberField } from "../../ui";

/** One builder step: order, title, how many can be picked, default picks. */
export function StepCard({ builder, step, index, count }: { builder: Builder; step: BuilderStep; index: number; count: number }) {
  const { t, pick, num, locale } = useT();
  const data = useDemo((s) => s.data);
  const updateData = useDemo((s) => s.updateData);
  const toast = useUi((s) => s.toast);
  const [open, setOpen] = useState(false);

  const apply = (fn: (d: RestaurantData) => RestaurantData) => {
    const r = updateData(fn);
    if (!r.ok) toast(r.error, "bad");
  };

  const single = step.categories ? isSingleChoice(data, step) : false;
  const items = step.categories ? data.ingredients.filter((i) => !i.hidden && step.categories!.includes(i.category)) : [];
  const defaults = step.default ?? [];
  const min = step.min ?? 0;
  const max = step.max ?? 1;
  const summary = !step.categories
    ? ""
    : single
      ? t("editorsA.single")
      : min === 0
        ? `${t("editorsA.optional")} · ${t("editorsA.upTo", { n: max })}`
        : t("editorsA.fromTo", { min, max });

  return (
    <li className="rounded-2xl border-[1.5px] border-ink/10 bg-white">
      <div className="flex items-center gap-2 p-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-sm font-bold text-paper">{num(index + 1)}</span>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-start">
          <span className="min-w-0 flex-1">
            <b className="block truncate">{pick(step.title)}</b>
            {summary && <span className="block truncate text-xs text-muted">{summary}</span>}
          </span>
          <ChevronDown size={18} className={`shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            aria-label={t("editorsA.moveUp")}
            disabled={index === 0}
            onClick={() => apply((d) => moveStep(d, builder.key, index, -1))}
            className="grid size-10 place-items-center rounded-full bg-ink/5 disabled:opacity-30"
          >
            <ArrowUp size={17} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={t("editorsA.moveDown")}
            disabled={index === count - 1}
            onClick={() => apply((d) => moveStep(d, builder.key, index, 1))}
            className="grid size-10 place-items-center rounded-full bg-ink/5 disabled:opacity-30"
          >
            <ArrowDown size={17} aria-hidden="true" />
          </button>
        </div>
      </div>

      {open && (
        <div className="flex flex-col gap-4 border-t border-line p-3.5">
          <BiField label={t("editorsA.stepTitle")} value={step.title} onChange={(title) => apply((d) => updateStep(d, builder.key, step.key, { title }))} maxLength={40} />

          {step.categories && !single && (
            <div className="grid grid-cols-2 gap-3">
              <NumberField label={t("editorsA.min")} value={min} min={0} max={max} onChange={(n) => apply((d) => setStepRule(d, builder.key, step.key, n, max))} />
              <NumberField label={t("editorsA.max")} value={max} min={Math.max(1, min)} max={12} onChange={(n) => apply((d) => setStepRule(d, builder.key, step.key, min, n))} />
            </div>
          )}
          {step.categories && single && <p className="rounded-xl bg-ink/5 px-3 py-2 text-sm font-bold">{t("editorsA.single")}</p>}

          {step.count && (
            <div>
              <NumberField
                label={t("editorsA.maxPortions")}
                value={step.count.max}
                min={1}
                max={step.count.labels.ar.length}
                onChange={(n) => apply((d) => setCountMax(d, builder.key, step.key, n))}
              />
              <span className="mt-1 block text-xs text-muted">
                {step.count.labels[locale].slice(0, step.count.max).join(" / ")}
              </span>
            </div>
          )}

          {items.length > 0 && (
            <div>
              <span className="label">{t("editorsA.defaults")}</span>
              <p className="-mt-1 mb-2 text-xs text-muted">{t("editorsA.defaultsHint")}</p>
              <div className="flex flex-wrap gap-1.5">
                {items.map((ing) => {
                  const on = defaults.includes(ing.key);
                  return (
                    <button
                      key={ing.key}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        apply((d) => setStepDefaults(d, builder.key, step.key, on ? defaults.filter((k) => k !== ing.key) : [...defaults, ing.key]))
                      }
                      className={`flex h-10 items-center gap-1 rounded-full px-3.5 text-sm font-bold ${on ? "bg-ink text-paper" : "bg-white ring-1 ring-line"}`}
                    >
                      {on && <Check size={14} aria-hidden="true" />}
                      {pick(ing.name)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
