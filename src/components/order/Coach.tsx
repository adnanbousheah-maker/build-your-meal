"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Hand, Layers3, ShoppingBag, X } from "lucide-react";
import { useT } from "@/i18n";
import type { MessageKey } from "@/i18n";

/**
 * Teaching the customer to build, without a manual:
 *  - a three-card intro the first time the builder opens,
 *  - one small tip at a time, each shown once, when it becomes useful.
 * "Seen" flags live in localStorage so returning customers aren't nagged.
 */

const PREFIX = "byo:coach:";
const listeners = new Set<() => void>();

function seen(id: string): boolean {
  try {
    return window.localStorage.getItem(PREFIX + id) === "1";
  } catch {
    return true;
  }
}

export function markSeen(id: string) {
  try {
    window.localStorage.setItem(PREFIX + id, "1");
  } catch {
    /* private mode: tips just show again next time */
  }
  listeners.forEach((l) => l());
}

export function resetCoach() {
  try {
    Object.keys(window.localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => window.localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Has this tip/intro been seen? (null before mount) */
export function useSeen(id: string): boolean | null {
  return useSyncExternalStore(subscribe, () => seen(id), () => null);
}

type Card = { icon: typeof Hand; t: MessageKey; b: MessageKey };
const CARDS: Card[] = [
  { icon: Layers3, t: "coach.t1", b: "coach.b1" },
  { icon: Hand, t: "coach.t2", b: "coach.b2" },
  { icon: ShoppingBag, t: "coach.t3", b: "coach.b3" },
];
/** The photo burger doesn't spin: the second card only teaches press-and-hold. */
const FLAT_CARDS: Card[] = [CARDS[0]!, { icon: Hand, t: "coach.t2Flat", b: "coach.b2Flat" }, CARDS[2]!];

/** First-run intro. `force` reopens it from the help button. */
export function CoachIntro({ open, onClose, spins = true }: { open: boolean; onClose: () => void; spins?: boolean }) {
  const { t, num } = useT();
  const [i, setI] = useState(0);
  if (!open) return null;
  const cards = spins ? CARDS : FLAT_CARDS;
  const card = cards[i]!;
  const Icon = card.icon;
  const last = i === cards.length - 1;
  const close = () => {
    markSeen("intro");
    setI(0);
    onClose();
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50" role="dialog" aria-modal="true" aria-labelledby="coach-title">
      <div className="byo-sheet-up mx-3 mb-[calc(var(--safe-bottom)+12px)] w-full max-w-[26rem] rounded-[30px] bg-paper p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex gap-1.5" aria-label={`${num(i + 1)} / ${num(cards.length)}`}>
            {cards.map((_, k) => (
              <span key={k} className={`h-1.5 rounded-full transition-all duration-300 ${k === i ? "w-6 bg-brand" : "w-1.5 bg-ink/15"}`} />
            ))}
          </div>
          <button type="button" onClick={close} className="grid size-10 place-items-center rounded-full text-muted active:scale-95" aria-label={t("coach.skip")}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div key={i} className="byo-fade-in flex flex-col items-center px-2 pb-2 pt-3 text-center">
          <div className="byo-coach-icon mb-4 grid size-20 place-items-center rounded-[26px] bg-brand-tint text-brand-strong">
            <Icon size={38} strokeWidth={1.8} aria-hidden="true" />
          </div>
          <h2 id="coach-title" className="text-[22px] font-bold leading-tight">
            {t(card.t)}
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">{t(card.b)}</p>
        </div>
        <div className="mt-4 flex gap-2">
          {!last && (
            <button type="button" onClick={close} className="h-13 flex-1 rounded-full text-[15px] font-bold text-muted active:scale-[.98]">
              {t("coach.skip")}
            </button>
          )}
          <button
            type="button"
            onClick={() => (last ? close() : setI(i + 1))}
            className="h-13 flex-[2] rounded-full bg-ink text-[15px] font-bold text-paper shadow-lg active:scale-[.98]"
          >
            {last ? t("coach.go") : t("coach.next")}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * One tip bubble over the stage. Pass the tip that fits the moment; it
 * shows once, hides on tap or after a while, and never stacks.
 */
export function CoachTip({ id, text, ms = 6500, className = "" }: { id: string | null; text: string; ms?: number; className?: string }) {
  const isSeen = useSeen(id ?? "none");
  const { t } = useT();
  const [hidden, setHidden] = useState<string | null>(null);
  const show = !!id && isSeen === false && hidden !== id;

  useEffect(() => {
    if (!show || !id) return;
    const timer = setTimeout(() => {
      setHidden(id);
      markSeen(id);
    }, ms);
    return () => clearTimeout(timer);
  }, [show, id, ms]);

  if (!show || !id) return null;
  return (
    <div key={id} className={`byo-fade-in pointer-events-auto flex items-center gap-2 rounded-2xl bg-ink py-2 pe-1.5 ps-3.5 text-[13px] font-bold text-paper shadow-xl ${className}`} role="status">
      <span>{text}</span>
      <button
        type="button"
        onClick={() => {
          setHidden(id);
          markSeen(id);
        }}
        className="h-8 shrink-0 rounded-full bg-white/14 px-3 text-xs"
      >
        {t("coach.gotIt")}
      </button>
    </div>
  );
}
