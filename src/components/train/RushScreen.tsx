"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useT, type MessageKey } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useTraining } from "@/store/training";
import { useHeight } from "@/lib/hooks";
import { newId } from "@/lib/id";
import { playCoin, playNope, playPop, playTick } from "@/lib/sound";
import type { Catalog } from "@/engine/catalog";
import type { StaffProfile } from "@/engine/types";
import type { Layer } from "@/engine/stack";
import { generateRush } from "@/engine/training/rush";
import { scoreBurger, starsFor, type Mistake } from "@/engine/training/score";
import { badges, newBadges, trainingChoices, type Attempt } from "@/engine/training/progress";
import { rng } from "@/engine/random";
import { Stage } from "@/components/builder/Stage";
import { ChoiceGrid } from "./ChoiceGrid";
import { Ring } from "./parts";
import { mistakeText } from "./ResultScreen";
import type { TrainView } from "./TrainApp";

const MODES: MessageKey[] = ["kitchen.modeDineIn", "kitchen.modePickup", "kitchen.modeDelivery"];

interface Done {
  n: number;
  recipe: string;
  score: number;
  ok: boolean;
  seconds: number;
  mistakes: Mistake[];
}

/** Rush hour: 5 timed orders with modifiers, no hints, streak multiplier. */
export function RushScreen({ cat, staff, seed, go }: { cat: Catalog; staff: StaffProfile; seed: number; go: (v: TrainView) => void }) {
  const { t, pick, num } = useT();
  const sound = useDemo((s) => s.prefs.sound);
  const attempts = useTraining((s) => s.attempts);
  const add = useTraining((s) => s.add);
  const training = cat.data.training;
  const level = training.levels.find((l) => l.key === "rush");
  const pass = level?.pass_score ?? 85;

  const { orders, modes } = useMemo(() => {
    const r = rng(seed);
    const start = 20 + Math.floor(r() * 60);
    const list = generateRush(training, staff.assigned, seed, { startNumber: start });
    return { orders: list, modes: list.map(() => MODES[Math.floor(r() * MODES.length)]!) };
  }, [training, staff.assigned, seed]);
  const choices = useMemo(() => trainingChoices(cat.manifest, orders.map((o) => o.target), seed, 3), [cat.manifest, orders, seed]);
  const builder = cat.data.builders.find((b) => b.kind === "stack");

  const [idx, setIdx] = useState(0);
  const [layers, setLayers] = useState<Layer[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [deadline, setDeadline] = useState(() => Date.now() + (orders[0]?.seconds ?? 45) * 1000);
  const [orderStart, setOrderStart] = useState(() => Date.now());
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [points, setPoints] = useState(0);
  const [done, setDone] = useState<Done[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string; tip?: string } | null>(null);
  const seq = useRef(0);
  const session = useRef(newId());
  const lastTick = useRef(0);
  const [stageRef, stageH] = useHeight<HTMLDivElement>();

  const order = orders[idx];
  const left = Math.max(0, (deadline - now) / 1000);
  const busy = feedback !== null;

  const finishSession = useCallback(
    (all: Done[], total: number, best: number) => {
      const list: Attempt[] = all.map((d) => ({
        id: newId(),
        staff: staff.key,
        recipe: d.recipe,
        level: "rush",
        session: session.current,
        score: d.score,
        stars: starsFor(d.score),
        mistakes: d.mistakes.length,
        hints: 0,
        seconds: d.seconds,
        at: Date.now(),
        source: "demo",
      }));
      const before = badges(training, staff, attempts);
      add(list);
      const after = badges(training, staff, [...attempts, ...list]);
      const avg = Math.round(all.reduce((n, d) => n + d.score, 0) / Math.max(1, all.length));
      go({
        v: "result",
        result: {
          level: "rush",
          score: avg,
          stars: starsFor(avg),
          passed: avg >= pass,
          passScore: pass,
          points: total,
          // At most two per order, so every order's main slip is visible.
          mistakes: all.flatMap((d) => d.mistakes.slice(0, 2).map((m) => ({ order: d.n, m }))),
          avgSeconds: all.reduce((n, d) => n + d.seconds, 0) / Math.max(1, all.length),
          bestStreak: best,
          ok: all.filter((d) => d.ok).length,
          total: all.length,
          newBadges: newBadges(before, after),
        },
      });
    },
    [add, attempts, go, pass, staff, training],
  );

  const submit = useCallback(() => {
    if (!order || busy) return;
    const placed = layers.map((l) => l.asset);
    const res = scoreBurger(order.target, placed, training.scoring, { timeBonus: true, secondsLeft: Math.floor(left) });
    const ok = res.score >= pass;
    const nextStreak = ok ? streak + 1 : 0;
    const gained = ok ? Math.max(0, res.points) * Math.max(1, nextStreak) : 0;
    const seconds = Math.round((Date.now() - orderStart) / 1000);
    const entry: Done = { n: order.n, recipe: order.recipe.key, score: res.score, ok, seconds, mistakes: res.mistakes };
    const all = [...done, entry];
    const best = Math.max(bestStreak, nextStreak);
    setDone(all);
    setStreak(nextStreak);
    setBestStreak(best);
    setPoints((p) => p + gained);
    const first = res.mistakes[0];
    setFeedback(
      ok
        ? { ok, text: t("train.great", { n: gained }) }
        : {
            ok,
            text: placed.length === 0 ? t("train.timeUp") : first ? mistakeText(cat, first, t, pick) : t("train.timeUp"),
            tip: first?.tip ? pick(first.tip) : undefined,
          },
    );
    if (sound) (ok ? playCoin : playNope)();
    setTimeout(() => {
      setFeedback(null);
      if (idx + 1 >= orders.length) {
        finishSession(all, points + gained, best);
        return;
      }
      setIdx(idx + 1);
      setLayers([]);
      const start = Date.now();
      setOrderStart(start);
      setDeadline(start + (orders[idx + 1]?.seconds ?? 45) * 1000);
    }, ok ? 1100 : 2200);
  }, [order, busy, layers, training.scoring, left, pass, streak, orderStart, done, bestStreak, t, cat, pick, sound, idx, orders, finishSession, points]);

  // Clock: tick, warn in the last seconds, auto-serve at zero.
  useEffect(() => {
    if (busy) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [busy]);
  useEffect(() => {
    if (busy || !order) return;
    const s = Math.ceil(left);
    if (s <= 5 && s > 0 && s !== lastTick.current) {
      lastTick.current = s;
      if (sound) playTick();
    }
    if (left <= 0) {
      const id = setTimeout(submit, 0);
      return () => clearTimeout(id);
    }
  }, [left, busy, order, sound, submit]);

  const place = (asset: string) => {
    if (busy) return;
    setLayers((l) => [...l, { id: ++seq.current, asset }]);
    if (sound) playPop();
  };

  if (!order) return null;
  const urgent = left <= 10;

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col pt-[calc(var(--safe-top)+10px)]">
      <header className="flex items-center gap-3 px-4 pb-2">
        <Ring value={left / order.seconds} size={60} stroke={6} color={urgent ? "#EF4444" : "#F5B301"} track="#44403C">
          <b className={`text-lg tabular-nums ${urgent ? "byo-urgent text-[#FCA5A5]" : ""}`}>{num(Math.ceil(left))}</b>
        </Ring>
        <div className="min-w-0 flex-1">
          <b className="text-lg">{t("train.rushTitle")}</b>
          <div className="text-[13px] text-night-muted">{t("train.orderOf", { n: idx + 1, total: orders.length })}</div>
        </div>
        <div className="text-center">
          <div key={streak} className={`text-[26px] font-bold leading-none text-[#F97316] ${streak > 1 ? "byo-pop" : ""}`}>
            x{num(Math.max(1, streak))}
          </div>
          <div className="text-[11px] text-night-muted">{t("train.streak")}</div>
        </div>
      </header>

      <div className="flex gap-1.5 px-4 pb-2.5" aria-hidden="true">
        {orders.map((_, i) => (
          <i
            key={i}
            className={`h-1.5 flex-1 rounded-full ${
              i < done.length ? (done[i]!.ok ? "bg-ok-soft" : "bg-bad-soft") : i === idx ? "bg-gold" : "bg-night-3"
            }`}
          />
        ))}
      </div>

      {/* Ticket */}
      <div className="mx-4 flex items-stretch gap-3 rounded-[18px] bg-night-text px-3.5 py-3 text-night">
        <span className="w-1.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="text-xs text-[#78716C]">{t("train.ticket", { n: order.n, mode: t(modes[idx]!) })}</div>
          <b className="text-lg">{pick(order.recipe.name)}</b>
          {order.modifiers.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {order.modifiers.map((m) => (
                <span
                  key={m.key}
                  className={`rounded-[10px] px-2.5 py-0.5 text-[13px] font-bold ${m.remove ? "bg-[#FEE2E2] text-[#B91C1C]" : "bg-[#FEF3C7] text-[#92400E]"}`}
                >
                  {pick(m.label)}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Stage */}
      <div
        ref={stageRef}
        className={`relative mx-4 mt-3 min-h-0 flex-1 overflow-hidden rounded-[24px] bg-[radial-gradient(circle_at_50%_30%,#3A3330,#231F1D)] ${
          urgent && !busy ? "shadow-[inset_0_0_0_3px_rgb(239_68_68/0.4)]" : ""
        }`}
      >
        <div className="absolute inset-x-0 bottom-5 flex justify-center">
          <Stage layers={layers} stage={builder?.stage_asset} width={210} maxHeight={Math.max(110, stageH - 40)} replayKey={idx} />
        </div>
        {feedback && (
          <div
            className={`byo-toast absolute inset-x-3.5 top-3.5 z-10 flex items-start gap-2 rounded-[14px] px-3 py-2.5 text-[13px] ${
              feedback.ok ? "bg-[#14532D] text-[#DCFCE7]" : "bg-[#7F1D1D] text-[#FEE2E2]"
            }`}
            role="status"
          >
            {feedback.ok ? <CheckCircle2 size={18} className="shrink-0" aria-hidden="true" /> : <AlertTriangle size={18} className="shrink-0 text-[#FCA5A5]" aria-hidden="true" />}
            <span>
              <b>{feedback.text}</b>
              {feedback.tip ? ` ${feedback.tip}` : ""}
            </span>
          </div>
        )}
      </div>

      <div className="max-h-[33dvh] overflow-y-auto px-4 pt-3">
        <ChoiceGrid cat={cat} choices={choices} onPick={place} disabled={busy} />
      </div>
      <div className="flex gap-2 px-4 pb-[calc(var(--safe-bottom)+14px)] pt-3">
        <button
          type="button"
          onClick={() => setLayers((l) => l.slice(0, -1))}
          disabled={busy || !layers.length}
          className="h-[54px] rounded-full border-2 border-night-3 px-4 text-sm font-bold disabled:opacity-40"
        >
          {t("train.undo")}
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={busy}
          className="h-[54px] flex-1 rounded-full bg-gold text-base font-bold text-night active:scale-[.97] disabled:opacity-60"
        >
          {t("train.submitOrder")}
        </button>
      </div>
    </div>
  );
}
