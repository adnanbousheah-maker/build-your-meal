"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BookOpen, ChevronRight, Dumbbell, Flame, Timer } from "lucide-react";
import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useTraining } from "@/store/training";
import type { Catalog } from "@/engine/catalog";
import type { StaffProfile } from "@/engine/types";
import { badges, readiness, streakDays } from "@/engine/training/progress";
import { BurgerStack } from "@/components/pack/BurgerStack";
import { Sheet } from "@/components/ui/Sheet";
import { LangToggle } from "@/components/ui/LangToggle";
import { BADGE_COLOR, BADGE_ICON, LevelBar, Ring, useBadgeName } from "./parts";
import type { TrainView } from "./TrainApp";

export function TrainHome({ cat, staff, go }: { cat: Catalog; staff: StaffProfile; go: (v: TrainView) => void }) {
  const { t, pick, num } = useT();
  const r = useDemo((s) => s.data.restaurant);
  const attempts = useTraining((s) => s.attempts);
  const setStaff = useTraining((s) => s.setStaff);
  const training = cat.data.training;
  const ready = useMemo(() => readiness(training, staff, attempts), [training, staff, attempts]);
  const myBadges = useMemo(() => badges(training, staff, attempts), [training, staff, attempts]);
  const [now] = useState(() => Date.now());
  const streak = streakDays(attempts, staff.key, now, new Date(now).getTimezoneOffset());
  const badgeName = useBadgeName(cat);
  const [chooser, setChooser] = useState<string | null>(null);
  const rushLevel = training.levels.find((l) => l.key === "rush");
  const nextRecipe = training.recipes.find((x) => x.key === ready.next);

  const recipeOf = (key: string) => training.recipes.find((x) => x.key === key);
  const chosen = chooser ? recipeOf(chooser) : undefined;
  const chosenProgress = ready.recipes.find((p) => p.recipe === chooser);

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 pb-[calc(var(--safe-bottom)+28px)] pt-[calc(var(--safe-top)+14px)]">
      <header className="flex items-center gap-3">
        <Link href="/" aria-label={t("common.back")} className="grid size-11 shrink-0 place-items-center rounded-full bg-night-2 active:scale-95">
          <ChevronRight size={20} className="rotate-180 rtl:rotate-0" aria-hidden="true" />
        </Link>
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-gold text-lg font-bold text-night">{pick(staff.name).slice(0, 1)}</span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] text-night-muted">
            {pick(r.name)}
            {pick(staff.shift) ? ` · ${pick(staff.shift)}` : ""}
          </div>
          <b className="text-[19px]">{t("train.hello", { name: pick(staff.name) })}</b>
        </div>
        <div className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-night-2 px-3" title={t("train.streak")}>
          <Flame size={18} className="fill-[#F97316] text-[#F97316]" aria-hidden="true" />
          <b className="text-[15px]">{streak === 1 ? t("train.day") : t("train.days", { n: streak })}</b>
        </div>
      </header>
      <div className="mt-2 flex items-center justify-between">
        <button type="button" onClick={() => setStaff(null)} className="h-9 text-sm font-bold text-gold">
          {t("train.switchStaff")}
        </button>
        <LangToggle tone="dark" />
      </div>

      {/* Readiness */}
      <section className="mt-3 flex items-center gap-4 rounded-[24px] bg-[linear-gradient(135deg,#F5B301,var(--brand))] p-[18px] text-night">
        <Ring value={ready.percent / 100}>
          <b className="text-[22px]">{num(ready.percent)}٪</b>
        </Ring>
        <div className="min-w-0">
          <div className="text-[13px] font-bold">{t("train.readiness")}</div>
          <b className="block text-xl">{t("train.ofRecipes", { done: ready.mastered, total: ready.total })}</b>
          <div className="text-[13px]">
            {ready.total === 0 ? t("train.noRecipes") : nextRecipe ? t("train.leftNext", { name: pick(nextRecipe.name) }) : t("train.allDone")}
          </div>
        </div>
      </section>

      {/* Recipes */}
      <div className="mx-1 mb-2.5 mt-5 flex items-baseline justify-between">
        <b className="text-[17px]">{t("train.yourRecipes")}</b>
        <span className="text-[13px] text-night-muted">{t("train.path")}</span>
      </div>
      <ul className="flex flex-col gap-2.5">
        {ready.recipes.map((p) => {
          const rec = recipeOf(p.recipe);
          if (!rec) return null;
          const status = p.mastered
            ? t("train.mastered", { n: p.best ?? 100 })
            : !p.learn
              ? t("train.needsLearn")
              : !p.practice
                ? t("train.needsPractice")
                : t("train.needsRush");
          const isNext = p.recipe === ready.next;
          return (
            <li key={p.recipe}>
              <button
                type="button"
                onClick={() => setChooser(p.recipe)}
                className={`flex w-full items-center gap-3 rounded-[20px] bg-night-2 p-3 text-start active:scale-[.98] ${
                  isNext ? "ring-2 ring-gold" : ""
                }`}
              >
                <span className="grid h-[62px] w-[70px] shrink-0 place-items-center rounded-[14px] bg-[#3A3330]">
                  <BurgerStack layers={(rec.layers ?? []).map((l) => l.asset)} width={60} maxHeight={54} />
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[15px]">{pick(rec.name)}</b>
                  <span className="mt-1.5 block">
                    <LevelBar done={[p.learn, p.practice, p.rush]} />
                  </span>
                  <span className={`mt-1 block text-xs ${p.mastered ? "text-[#86EFAC]" : isNext ? "text-gold" : "text-night-muted"}`}>{status}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {rushLevel && ready.total > 0 && (
        <button
          type="button"
          onClick={() => go({ v: "rush", seed: Math.floor(Math.random() * 1e9) })}
          className="mt-3 flex h-14 items-center justify-center gap-2 rounded-full bg-gold text-base font-bold text-night active:scale-[.98]"
        >
          <Timer size={20} aria-hidden="true" />
          {t("train.rushCta")}
          <span className="text-sm font-medium opacity-75">
            · {t("train.rushHint", { n: rushLevel.orders ?? 5, s: rushLevel.seconds_per_order ?? 45 })}
          </span>
        </button>
      )}

      {/* Badges */}
      <b className="mx-1 mb-2.5 mt-6 text-[17px]">{t("train.badges")}</b>
      <div className="grid grid-cols-3 gap-2.5">
        {myBadges.map((b) => {
          const Icon = BADGE_ICON[b.key];
          return (
            <div
              key={b.key}
              className={`flex flex-col items-center gap-1.5 rounded-[18px] bg-night-2 px-1 py-2.5 text-center text-xs ${b.earned ? "" : "text-[#78716C]"}`}
            >
              <span
                className={`grid size-10 place-items-center rounded-full ${b.earned ? "text-night" : "bg-night-3"}`}
                style={b.earned ? { background: BADGE_COLOR[b.key] } : undefined}
              >
                <Icon size={20} aria-hidden="true" />
              </span>
              {badgeName(b)}
            </div>
          );
        })}
      </div>

      {/* Level chooser */}
      <Sheet open={!!chooser} onClose={() => setChooser(null)} title={chosen ? pick(chosen.name) : ""}>
        <p className="text-sm text-muted">{t("train.pickLevel")}</p>
        <div className="mt-3 flex flex-col gap-2.5">
          {(["learn", "practice"] as const).map((lv, i) => {
            const level = training.levels.find((l) => l.key === lv);
            const done = lv === "learn" ? chosenProgress?.learn : chosenProgress?.practice;
            const Icon = lv === "learn" ? BookOpen : Dumbbell;
            return (
              <button
                key={lv}
                type="button"
                onClick={() => {
                  if (!chooser) return;
                  setChooser(null);
                  go({ v: "play", recipe: chooser, level: lv });
                }}
                className="flex items-center gap-3 rounded-2xl bg-white p-3.5 text-start ring-1 ring-line active:scale-[.98]"
              >
                <span className={`grid size-11 place-items-center rounded-xl ${done ? "bg-ok text-white" : "bg-brand-soft text-brand-text"}`}>
                  <Icon size={22} aria-hidden="true" />
                </span>
                <span className="flex-1">
                  <b className="block">{t("train.levelSub", { n: i + 1, name: pick(level?.name) })}</b>
                  <span className="text-sm text-muted">
                    {lv === "learn" ? t("train.learnHint") : t("train.practiceHint", { n: level?.hints ?? 2 })}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </Sheet>
    </div>
  );
}
