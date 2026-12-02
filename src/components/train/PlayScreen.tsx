"use client";

import { useMemo, useRef, useState } from "react";
import { Check, ChevronRight, Lightbulb, Undo2 } from "lucide-react";
import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useTraining } from "@/store/training";
import { useHeight } from "@/lib/hooks";
import { newId } from "@/lib/id";
import { playNope, playPop } from "@/lib/sound";
import type { Catalog } from "@/engine/catalog";
import type { StaffProfile } from "@/engine/types";
import type { Layer } from "@/engine/stack";
import { checkLayer, expandLayers, nextLayer, scoreBurger, starsFor } from "@/engine/training/score";
import { badges, newBadges, trainingChoices } from "@/engine/training/progress";
import { hashSeed } from "@/engine/random";
import { Stage } from "@/components/builder/Stage";
import { ChoiceGrid } from "./ChoiceGrid";
import type { TrainView } from "./TrainApp";

/** Learn (recipe + ghost guide, mistakes blocked) and Practice (hidden recipe, hints, scored). */
export function PlayScreen({
  cat,
  staff,
  recipeKey,
  level,
  go,
}: {
  cat: Catalog;
  staff: StaffProfile;
  recipeKey: string;
  level: "learn" | "practice";
  go: (v: TrainView) => void;
}) {
  const { t, pick, num } = useT();
  const sound = useDemo((s) => s.prefs.sound);
  const attempts = useTraining((s) => s.attempts);
  const add = useTraining((s) => s.add);
  const training = cat.data.training;
  const recipe = training.recipes.find((r) => r.key === recipeKey)!;
  const lv = training.levels.find((l) => l.key === level);
  const learn = level === "learn";
  const flat = useMemo(() => expandLayers(recipe), [recipe]);
  const choices = useMemo(() => trainingChoices(cat.manifest, [recipe], hashSeed(recipeKey + level), 3), [cat.manifest, recipe, recipeKey, level]);
  const builder = cat.data.builders.find((b) => b.key === recipe.builder);

  const [layers, setLayers] = useState<Layer[]>([]);
  const [wrong, setWrong] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "bad" | "tip"; text: string } | null>(null);
  const [shake, setShake] = useState<string | null>(null);
  const [flash, setFlash] = useState<"ok" | "bad" | null>(null);
  const seq = useRef(0);
  const [startedAt] = useState(() => Date.now());
  const [stageRef, stageH] = useHeight<HTMLDivElement>();
  const placed = layers.map((l) => l.asset);
  const hintsLeft = (lv?.hints ?? 2) - hintsUsed;
  const next = nextLayer(recipe, placed.length);
  const prefixOk = placed.every((a, i) => flat[i] === a);

  const nameOf = (asset: string) => pick(cat.manifest.burger[asset]?.name) || asset;

  const blink = (k: "ok" | "bad") => {
    setFlash(k);
    setTimeout(() => setFlash(null), 450);
  };

  const finish = (finalLayers: string[], wrongTaps = wrong) => {
    const now = new Date().getTime();
    const before = badges(training, staff, attempts);
    let score: number;
    let mistakes: ReturnType<typeof scoreBurger>["mistakes"] = [];
    if (learn) {
      score = Math.max(0, Math.round((100 * flat.length) / (flat.length + wrongTaps)));
    } else {
      const res = scoreBurger(recipe, finalLayers, training.scoring, { hintsUsed });
      score = res.score;
      mistakes = res.mistakes;
    }
    const attempt = {
      id: newId(),
      staff: staff.key,
      recipe: recipe.key,
      level,
      score,
      stars: starsFor(score),
      mistakes: learn ? wrongTaps : mistakes.length,
      hints: hintsUsed,
      seconds: Math.round((now - startedAt) / 1000),
      at: now,
      source: "demo" as const,
    };
    add([attempt]);
    const after = badges(training, staff, [...attempts, attempt]);
    const pass = lv?.pass_score ?? 0;
    go({
      v: "result",
      result: {
        level,
        recipe: recipe.key,
        score,
        stars: starsFor(score),
        passed: score >= pass,
        passScore: pass,
        points: score,
        mistakes: mistakes.map((m) => ({ m })),
        newBadges: newBadges(before, after),
      },
    });
  };

  const place = (asset: string) => {
    if (learn) {
      const res = checkLayer(recipe, placed, asset);
      if (!res.ok) {
        setWrong((w) => w + 1);
        setShake(asset);
        setTimeout(() => setShake(null), 450);
        blink("bad");
        if (sound) playNope();
        setMessage({ tone: "bad", text: res.tip ? t("train.wrong", { tip: pick(res.tip) }) : t("train.wrongNoTip") });
        return;
      }
      setMessage(null);
    }
    const nextLayers = [...layers, { id: ++seq.current, asset }];
    setLayers(nextLayers);
    setHint(null);
    blink("ok");
    if (sound) playPop();
    const all = nextLayers.map((l) => l.asset);
    const done = learn ? all.length === flat.length : cat.manifest.burger[asset]?.category === "bun_top";
    if (done) setTimeout(() => finish(all), learn ? 900 : 700);
  };

  const takeHint = () => {
    if (hintsLeft <= 0) return;
    const target = prefixOk ? next : null;
    setHintsUsed((h) => h + 1);
    setHint(target ? t("train.hintShow", { name: nameOf(target.asset) }) : t("train.undo"));
  };

  const restart = () => {
    setLayers([]);
    setWrong(0);
    setMessage(null);
    setHint(null);
  };

  // Learn: show the tip for the layer to place next (why it goes there).
  const tip = learn && next?.tip ? pick(next.tip) : null;

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col pt-[calc(var(--safe-top)+10px)]">
      <header className="flex items-center gap-2.5 px-4 pb-2.5">
        <button
          type="button"
          onClick={() => window.history.back()}
          aria-label={t("common.back")}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-night-2 active:scale-95"
        >
          <ChevronRight size={20} className="rotate-180 rtl:rotate-0" aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1">
          <b className="block truncate text-[17px]">{pick(recipe.name)}</b>
          <div className="text-xs text-night-muted">
            {t("train.levelSub", { n: learn ? 1 : 2, name: pick(lv?.name) })} · {learn ? t("train.learnHint") : t("train.practiceHint", { n: lv?.hints ?? 2 })}
          </div>
        </div>
        <div className="flex h-9 shrink-0 items-center rounded-full bg-night-2 px-3 text-sm font-bold text-gold tabular-nums">
          {t("train.layersCount", { done: num(placed.length), total: num(flat.length) })}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 gap-2.5 px-4">
        {/* Stage */}
        <div
          ref={stageRef}
          className={`relative min-w-0 flex-1 overflow-hidden rounded-[24px] bg-[radial-gradient(circle_at_50%_30%,#3A3330,#231F1D)] transition-shadow ${
            flash === "bad" ? "shadow-[inset_0_0_0_3px_#EF4444]" : flash === "ok" ? "shadow-[inset_0_0_0_3px_#22C55E]" : ""
          }`}
        >
          {learn && next && (
            <div className="absolute inset-x-2.5 top-2.5 z-10 rounded-xl border-2 border-dashed border-gold bg-gold/10 px-2 py-1.5 text-center text-[13px] font-bold text-gold">
              {t("train.goesHere", { name: nameOf(next.asset) })}
              {next.qty > 1 ? ` · ${num(next.qty - next.remaining + 1)}/${num(next.qty)}` : ""}
            </div>
          )}
          <div className="absolute inset-x-0 bottom-[86px] flex justify-center">
            <Stage
              layers={layers}
              stage={builder?.stage_asset}
              width={190}
              maxHeight={Math.max(120, stageH - 140)}
              ghost={learn && next ? next.asset : null}
            />
          </div>
          {(message || tip || hint) && (
            <div
              className={`absolute inset-x-3 bottom-3 z-10 rounded-[14px] px-2.5 py-2 text-xs leading-relaxed ${
                message?.tone === "bad" ? "byo-shake bg-[#7F1D1D] text-[#FEE2E2]" : "bg-night-text text-night"
              }`}
              role="status"
            >
              {message ? (
                message.text
              ) : hint ? (
                <b>{hint}</b>
              ) : (
                <>
                  <b>{t("train.why")}</b> {tip}
                </>
              )}
            </div>
          )}
        </div>

        {/* Recipe (learn) / hidden (practice) */}
        <aside className="flex w-[124px] shrink-0 flex-col gap-1.5 overflow-y-auto rounded-[20px] bg-night-2 px-2.5 py-3 text-[13px]">
          <b className="text-night-muted">{t("train.recipe")}</b>
          {(recipe.layers ?? []).map((l, i) => {
            const startAt = (recipe.layers ?? []).slice(0, i).reduce((n, x) => n + x.qty, 0);
            const done = learn ? placed.length >= startAt + l.qty : false;
            const current = learn && next?.step === i;
            if (!learn) {
              return (
                <div key={i} className="flex items-center gap-1.5 text-night-muted">
                  <span className="w-4 text-end">{num(i + 1)}</span>
                  <span className="h-3 flex-1 rounded bg-night-3" />
                </div>
              );
            }
            return (
              <div
                key={i}
                className={`flex gap-1.5 rounded-lg ${current ? "bg-gold px-1.5 py-0.5 font-bold text-night" : done ? "text-[#86EFAC]" : ""}`}
              >
                <span className={`w-4 shrink-0 text-end ${!current && !done ? "text-[#78716C]" : ""}`}>
                  {done ? <Check size={14} className="inline" aria-hidden="true" /> : num(i + 1)}
                </span>
                <span className="min-w-0">
                  {nameOf(l.asset)}
                  {l.qty > 1 ? ` ×${num(l.qty)}` : ""}
                </span>
              </div>
            );
          })}
        </aside>
      </div>

      <div className="flex items-baseline justify-between px-5 pb-2 pt-3">
        <b className="text-base">{t("train.nextLayer")}</b>
        <span className="text-xs text-night-muted">{t("train.tapToPlace")}</span>
      </div>
      <div className="max-h-[30dvh] overflow-y-auto px-4">
        <ChoiceGrid cat={cat} choices={choices} onPick={place} shake={shake} />
      </div>

      <div className="flex gap-2 px-4 pb-[calc(var(--safe-bottom)+14px)] pt-3">
        <button type="button" onClick={restart} className="h-[52px] rounded-full border-2 border-night-3 px-4 text-sm font-bold active:scale-[.97]">
          {t("train.restart")}
        </button>
        {!learn && (
          <>
            <button
              type="button"
              onClick={() => setLayers((l) => l.slice(0, -1))}
              disabled={!layers.length}
              aria-label={t("train.undo")}
              className="grid size-[52px] shrink-0 place-items-center rounded-full border-2 border-night-3 disabled:opacity-40"
            >
              <Undo2 size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={takeHint}
              disabled={hintsLeft <= 0}
              className="flex h-[52px] shrink-0 items-center gap-1 rounded-full border-2 border-night-3 px-3 text-sm font-bold disabled:opacity-40"
            >
              <Lightbulb size={17} aria-hidden="true" />
              {hintsLeft > 0 ? t("train.hint", { n: hintsLeft }) : t("train.noHints")}
            </button>
            <button
              type="button"
              onClick={() => finish(placed)}
              disabled={placed.length < 2}
              className="h-[52px] flex-1 rounded-full bg-gold text-[15px] font-bold text-night active:scale-[.97] disabled:opacity-50"
            >
              {t("train.finish")}
            </button>
          </>
        )}
        {learn && (
          <button
            type="button"
            onClick={() => go({ v: "play", recipe: recipe.key, level: "practice" })}
            className="h-[52px] flex-1 rounded-full bg-gold text-[15px] font-bold text-night active:scale-[.97]"
          >
            {t("train.tryPractice")}
          </button>
        )}
      </div>
    </div>
  );
}
