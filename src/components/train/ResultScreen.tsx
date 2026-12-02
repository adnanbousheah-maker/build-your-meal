"use client";

import { useEffect, useRef } from "react";
import { useT, type MessageKey, type Vars } from "@/i18n";
import { useMotionOk } from "@/lib/useMotionOk";
import { playCoin } from "@/lib/sound";
import { useDemo } from "@/store/demo";
import type { Catalog } from "@/engine/catalog";
import type { Mistake } from "@/engine/training/score";
import type { Badge, LevelKey } from "@/engine/training/progress";
import { BADGE_COLOR, BADGE_ICON, Stars, useBadgeName } from "./parts";
import type { TrainView } from "./TrainApp";

export interface TrainResult {
  level: LevelKey;
  /** Recipe trained (learn/practice); rush covers several. */
  recipe?: string;
  score: number;
  stars: 0 | 1 | 2 | 3;
  passed: boolean;
  passScore: number;
  points: number;
  mistakes: { order?: number; m: Mistake }[];
  avgSeconds?: number;
  bestStreak?: number;
  ok?: number;
  total?: number;
  newBadges: Badge[];
}

export function mistakeText(
  cat: Catalog,
  m: Mistake,
  t: (k: MessageKey, v?: Vars) => string,
  pick: (x: { ar: string; en: string } | undefined) => string,
): string {
  const item = pick(cat.manifest.burger[m.item]?.name) || m.item;
  if (m.kind === "missing") return t("train.m_missing", { item });
  if (m.kind === "extra") return t("train.m_extra", { item });
  if (m.kind === "wrong_qty") return t("train.m_wrong_qty", { item, actual: Number(m.actual ?? 0), expected: Number(m.expected ?? 0) });
  return t("train.m_wrong_order", { item });
}

export function ResultScreen({ cat, result, go }: { cat: Catalog; result: TrainResult; go: (v: TrainView) => void }) {
  const { t, pick, num } = useT();
  const sound = useDemo((s) => s.prefs.sound);
  const motionOk = useMotionOk();
  const badgeName = useBadgeName(cat);
  const played = useRef(false);
  const level = cat.data.training.levels.find((l) => l.key === result.level);
  const recipe = cat.data.training.recipes.find((r) => r.key === result.recipe);

  useEffect(() => {
    if (played.current) return;
    played.current = true;
    if (result.passed && sound) playCoin();
  }, [result.passed, sound]);

  const retry = () => {
    if (result.level === "rush") go({ v: "rush", seed: Math.floor(Math.random() * 1e9) });
    else if (result.recipe) go({ v: "play", recipe: result.recipe, level: result.level });
  };
  const nextStep = () => {
    if (result.level === "learn" && result.recipe) go({ v: "play", recipe: result.recipe, level: "practice" });
    else if (result.level === "practice" && result.passed) go({ v: "rush", seed: Math.floor(Math.random() * 1e9) });
    else go({ v: "home" });
  };
  const nextLabel =
    result.level === "learn" ? t("train.tryPractice") : result.level === "practice" && result.passed ? t("train.tryRush") : t("train.home");

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center px-4 pb-[calc(var(--safe-bottom)+100px)] pt-[calc(var(--safe-top)+32px)]">
      <div className="text-sm text-night-muted">
        {recipe ? t("train.resultTitle", { level: pick(level?.name), recipe: pick(recipe.name) }) : pick(level?.name)}
      </div>
      <div className="mt-3.5">
        <Stars n={result.stars} />
      </div>
      <div className={`mt-2 text-[64px] font-bold leading-none ${motionOk ? "byo-pop" : ""}`}>{num(result.score)}٪</div>
      <div className={`mt-1 text-base font-bold ${result.passed ? "text-[#86EFAC]" : "text-gold"}`}>
        {result.level === "learn"
          ? t("train.learned")
          : result.passed
            ? `${t("train.passed")}${result.total ? ` · ${t("train.ordersOk", { ok: result.ok ?? 0, total: result.total })}` : ""}`
            : t("train.failed", { n: result.passScore })}
      </div>

      {result.level === "rush" && (
        <div className="mt-5 grid w-full grid-cols-3 gap-2.5">
          <Stat value={t("train.seconds", { n: Math.round(result.avgSeconds ?? 0) })} label={t("train.avgTime")} />
          <Stat value={`x${num(result.bestStreak ?? 0)}`} label={t("train.bestStreak")} accent />
          <Stat value={`+${num(result.points)}`} label={t("train.points")} />
        </div>
      )}

      <section className="mt-4 w-full rounded-[20px] bg-night-2 p-3.5">
        <b className="text-[15px]">{t("train.whereWrong")}</b>
        {result.mistakes.length === 0 ? (
          <p className="mt-2 text-sm text-[#86EFAC]">{t("train.perfect")}</p>
        ) : (
          <ol className="mt-1">
            {result.mistakes.slice(0, 6).map(({ order, m }, i) => (
              <li key={i} className="mt-2.5 flex items-start gap-2.5 text-sm">
                <span
                  className={`grid size-[26px] shrink-0 place-items-center rounded-full font-bold ${
                    m.kind === "missing" || m.kind === "extra" ? "bg-[#7F1D1D] text-[#FCA5A5]" : "bg-[#78350F] text-[#FCD34D]"
                  }`}
                >
                  {num(i + 1)}
                </span>
                <div>
                  <b>{order ? t("train.orderMistake", { n: order, text: mistakeText(cat, m, t, pick) }) : mistakeText(cat, m, t, pick)}</b>
                  {m.tip && <div className="text-[13px] text-night-muted">{pick(m.tip)}</div>}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {result.newBadges.map((b) => {
        const Icon = BADGE_ICON[b.key];
        return (
          <div key={b.key} className="byo-toast mt-3.5 flex w-full items-center gap-3 rounded-[20px] bg-[linear-gradient(135deg,#F5B301,var(--brand))] p-3.5 text-night">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-night" style={{ color: BADGE_COLOR[b.key] }}>
              <Icon size={24} aria-hidden="true" />
            </span>
            <div>
              <b className="text-base">{t("train.newBadge", { name: badgeName(b) })}</b>
              <div className="text-[13px]">{t("train.managerSees")}</div>
            </div>
          </div>
        );
      })}

      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto flex w-full max-w-md gap-2.5 bg-[linear-gradient(transparent,var(--color-night)_30%)] px-4 pb-[calc(var(--safe-bottom)+16px)] pt-6">
        <button type="button" onClick={retry} className="h-[54px] rounded-full border-2 border-night-3 px-5 text-[15px] font-bold active:scale-[.97]">
          {t("train.retry")}
        </button>
        <button type="button" onClick={nextStep} className="h-[54px] flex-1 rounded-full bg-gold text-[15px] font-bold text-night active:scale-[.97]">
          {nextLabel}
        </button>
      </div>
    </div>
  );
}

function Stat({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <div className="rounded-[18px] bg-night-2 p-3 text-center">
      <b className={`block text-[22px] ${accent ? "text-[#F97316]" : ""}`}>{value}</b>
      <span className="text-xs text-night-muted">{label}</span>
    </div>
  );
}
