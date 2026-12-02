"use client";

import { Star } from "lucide-react";
import { useT } from "@/i18n";
import { BurgerStack } from "@/components/pack/BurgerStack";
import { useInView } from "@/lib/hooks";
import { useDemo } from "@/store/demo";

/** Idea 1: a burger builds itself, then the real "make it a double?" offer pops up. */
export function OrderingVisual() {
  const { pick, money } = useT();
  const presets = useDemo((s) => s.data.presets);
  const builder = useDemo((s) => s.data.builders.find((b) => b.kind === "stack"));
  const ingredients = useDemo((s) => s.data.ingredients);
  const rules = useDemo((s) => s.data.upsell_rules);
  const [ref, inView] = useInView<HTMLDivElement>();

  const burgers = presets.filter((p) => p.builder === builder?.key);
  const preset = burgers[1] ?? burgers[0];
  const protein = ingredients.find((i) => i.category === "protein" && i.extra_price && !i.hidden);
  const rule = rules.find((r) => r.offer.action === "set_count" && r.enabled !== false);
  const offer = rule && protein ? pick(rule.message).replace("{price}", money(protein.extra_price ?? 0)) : null;

  return (
    <div ref={ref} className="flex h-28 items-end justify-center gap-3 overflow-hidden rounded-2xl bg-brand-soft px-3 pb-2">
      {inView && preset && <BurgerStack layers={preset.layers} width={92} build gapMs={150} />}
      {inView && offer && (
        <div className="byo-toast mb-4 max-w-[62%] rounded-2xl bg-ink px-3 py-2 text-xs font-bold leading-snug text-paper shadow-lg" style={{ animationDelay: "1.7s" }}>
          {offer}
        </div>
      )}
    </div>
  );
}

/** Idea 2: stars reveal + score, like the training result screen. */
export function TrainingVisual() {
  const { num } = useT();
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className="flex h-28 items-center justify-center gap-3 rounded-2xl bg-night text-night-text">
      {inView &&
        [0, 1, 2].map((i) => (
          <Star
            key={i}
            size={i === 1 ? 44 : 34}
            className="byo-star text-gold"
            fill="currentColor"
            style={{ animationDelay: `${i * 220}ms` }}
            aria-hidden="true"
          />
        ))}
      {inView && (
        <span className="byo-pop ms-1 rounded-full bg-ok-soft px-3 py-1 text-sm font-bold text-night" style={{ animationDelay: "750ms" }}>
          {num(0.96, { style: "percent" })}
        </span>
      )}
    </div>
  );
}

const BARS = [22, 30, 48, 40, 36, 58, 88, 100, 72, 44];

/** Idea 3: orders-by-hour bars growing, peak hours in brand colour. */
export function DashboardVisual() {
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className="flex h-28 items-end gap-1.5 rounded-2xl bg-white px-4 pb-3 pt-4 ring-1 ring-line" dir="ltr">
      {inView &&
        BARS.map((h, i) => (
          <span
            key={i}
            className={`byo-grow-up flex-1 rounded-t-md ${h >= 85 ? "bg-brand" : "bg-brand-tint"}`}
            style={{ height: `${h}%`, animationDelay: `${i * 60}ms` }}
          />
        ))}
    </div>
  );
}
