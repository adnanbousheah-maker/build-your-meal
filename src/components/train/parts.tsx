"use client";

import { Award, Crown, Flame, Rocket, ShieldCheck, Star, Zap } from "lucide-react";
import type { ReactNode } from "react";
import { useT } from "@/i18n";
import type { Badge, BadgeKey } from "@/engine/training/progress";
import { SPEEDY_SECONDS } from "@/engine/training/progress";
import type { Catalog } from "@/engine/catalog";

export const BADGE_ICON: Record<BadgeKey, typeof Award> = {
  first_build: Rocket,
  mastered_one: Award,
  speedy: Zap,
  flawless_10: ShieldCheck,
  rush_hero: Flame,
  whole_menu: Crown,
};

export const BADGE_COLOR: Record<BadgeKey, string> = {
  first_build: "#38BDF8",
  mastered_one: "#F5B301",
  speedy: "#F97316",
  flawless_10: "#22C55E",
  rush_hero: "#EF4444",
  whole_menu: "#A78BFA",
};

export function useBadgeName(cat: Catalog) {
  const { t, pick } = useT();
  return (b: Badge) => {
    if (b.key === "mastered_one") {
      const r = cat.data.training.recipes.find((x) => x.key === b.recipe);
      return r ? t("train.badge_mastered_one", { recipe: pick(r.name) }) : t("train.badge_mastered_none");
    }
    if (b.key === "speedy") return t("train.badge_speedy", { n: SPEEDY_SECONDS });
    return t(`train.badge_${b.key}`);
  };
}

/** Progress ring (SVG). */
export function Ring({ value, size = 84, stroke = 9, color = "#1C1917", track = "rgb(28 25 23 / 0.18)", children }: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.max(0, Math.min(1, value)))}
          style={{ transition: "stroke-dashoffset 400ms linear, stroke 300ms" }}
        />
      </svg>
      <div className="relative">{children}</div>
    </div>
  );
}

export function Stars({ n, size = 64 }: { n: number; size?: number }) {
  const { t } = useT();
  return (
    <div className="flex items-start gap-1.5" role="img" aria-label={t("train.stars", { n })}>
      {[0, 1, 2].map((i) => (
        <Star
          key={i}
          size={i === 1 ? size * 1.25 : size}
          className={`${i < n ? "byo-star fill-gold text-gold" : "fill-night-3 text-night-3"} ${i === 1 ? "-mt-3" : ""}`}
          style={{ animationDelay: `${i * 180}ms` }}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

/** Three-part level bar: learn · practice · rush. */
export function LevelBar({ done }: { done: [boolean, boolean, boolean] }) {
  const all = done.every(Boolean);
  return (
    <div className="flex gap-1" aria-hidden="true">
      {done.map((d, i) => (
        <i key={i} className={`h-1.5 flex-1 rounded-full ${d ? (all ? "bg-ok-soft" : "bg-gold") : "bg-night-3"}`} />
      ))}
    </div>
  );
}
