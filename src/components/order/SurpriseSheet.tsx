"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Dices, Hammer } from "lucide-react";
import { useT, type MessageKey } from "@/i18n";
import { useCart } from "@/store/cart";
import { useDemo } from "@/store/demo";
import { useCatalog } from "@/lib/catalog";
import { useMotionOk } from "@/lib/useMotionOk";
import { playCoin, playTick } from "@/lib/sound";
import { surpriseBurger } from "@/engine/surprise";
import { priceBurger } from "@/engine/pricing";
import { funTitle } from "@/engine/titles";
import type { BurgerState } from "@/engine/stack";
import type { Ingredient } from "@/engine/types";
import { Sheet } from "@/components/ui/Sheet";
import { IngredientArt } from "./parts";

const ITEM_H = 92;
const STRIP = 14;

interface Reel {
  label: MessageKey;
  items: Ingredient[];
}

function reelsFor(all: Ingredient[], s: BurgerState, byAsset: (a: string) => Ingredient | undefined, seed: number): Reel[] {
  const picked = s.layers.map((l) => byAsset(l.asset)).filter((i): i is Ingredient => !!i);
  const of = (cats: string[]) => all.filter((i) => !i.hidden && cats.includes(i.category));
  const chosen = (cats: string[]) => picked.find((i) => cats.includes(i.category));
  let n = seed;
  const rnd = () => ((n = (n * 1103515245 + 12345) % 2147483648) / 2147483648);
  const strip = (pool: Ingredient[], end: Ingredient | undefined): Ingredient[] => {
    if (!pool.length) return [];
    const out = Array.from({ length: STRIP - 1 }, () => pool[Math.floor(rnd() * pool.length)]!);
    return [...out, end ?? pool[0]!];
  };
  const cheese = chosen(["cheese"]);
  const extra = chosen(["extra"]) ?? chosen(["sauce"]);
  return [
    { label: "order.reelProtein", items: strip(of(["protein"]), chosen(["protein"])) },
    { label: "order.reelCheese", items: strip(of(cheese ? ["cheese"] : ["veg"]), cheese ?? chosen(["veg"])) },
    { label: "order.reelExtra", items: strip(of(extra?.category === "extra" ? ["extra"] : ["sauce"]), extra) },
  ];
}

/** "فاجئني": a three-reel slot machine that lands on a random, valid burger. */
export function SurpriseSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, pick, money } = useT();
  const router = useRouter();
  const cat = useCatalog();
  const sound = useDemo((s) => s.prefs.sound);
  const startDraft = useCart((s) => s.startDraft);
  const motionOk = useMotionOk();

  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const [spinning, setSpinning] = useState(false);
  const [spins, setSpins] = useState(0);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);
  // The sheet stays mounted while closed: draw the reels (and fetch their
  // pictures) only once it has been opened.
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);

  const result = useMemo(() => (cat ? surpriseBurger(cat, seed) : null), [cat, seed]);
  const reels = useMemo(
    () => (cat && result ? reelsFor(cat.data.ingredients, result, (a) => cat.byAsset.get(a)?.ingredient, seed) : []),
    [cat, result, seed],
  );

  const spin = () => {
    setSeed(Math.floor(Math.random() * 1e9));
    setSpins((n) => n + 1);
    if (!motionOk) return;
    setSpinning(true);
    if (sound) {
      if (ticker.current) clearInterval(ticker.current);
      ticker.current = setInterval(playTick, 90);
    }
    setTimeout(() => {
      setSpinning(false);
      if (ticker.current) clearInterval(ticker.current);
      if (sound) playCoin();
    }, 1950);
  };

  // First open: spin right away.
  useEffect(() => {
    if (open && spins === 0) {
      const id = setTimeout(spin, 250);
      return () => clearTimeout(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- spin once per open
  }, [open]);
  useEffect(() => () => {
    if (ticker.current) clearInterval(ticker.current);
  }, []);

  const build = () => {
    if (!result) return;
    startDraft(result, "surprise");
    onClose();
    router.push("/order/build/");
  };

  const title = cat && result ? funTitle(cat, result) : null;
  const price = cat && result ? priceBurger(cat, result).subtotal : 0;
  const landed = spins > 0 && !spinning;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t("order.surpriseTitle")}
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={spin} disabled={spinning} className="btn-ghost h-14 flex-1 text-base disabled:opacity-50">
            <Dices size={20} aria-hidden="true" />
            {spins ? t("order.spinAgain") : t("order.spin")}
          </button>
          <button type="button" onClick={build} disabled={!landed} className="btn-primary h-14 flex-[1.3] disabled:opacity-50">
            <Hammer size={18} aria-hidden="true" />
            {t("order.buildIt")}
          </button>
        </div>
      }
    >
      <p className="text-sm text-muted">{t("order.surpriseHint")}</p>
      <div className="mt-4 rounded-[26px] bg-ink p-3 shadow-inner">
        <div className="grid grid-cols-3 gap-2">
          {opened && reels.map((reel, r) => (
            <div key={reel.label} className="flex flex-col items-center gap-1.5">
              <span className="text-[11px] font-bold text-gold">{t(reel.label)}</span>
              <div className="relative w-full overflow-hidden rounded-2xl bg-paper" style={{ height: ITEM_H }}>
                <div
                  key={seed}
                  className="absolute inset-x-0 top-0"
                  style={{
                    transform: `translateY(${-(reel.items.length - 1) * ITEM_H}px)`,
                    animation: spinning ? `byo-reel-${r} ${1.1 + r * 0.4}s cubic-bezier(.15,.85,.25,1) both` : undefined,
                  }}
                >
                  {reel.items.map((ing, i) => (
                    <div key={i} className="flex flex-col items-center justify-center gap-1 px-1" style={{ height: ITEM_H }}>
                      <IngredientArt asset={ing.asset ?? ing.asset_top} className="h-10 w-full" />
                      <span className="line-clamp-1 text-center text-xs font-bold">{pick(ing.name)}</span>
                    </div>
                  ))}
                </div>
                <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(var(--paper),transparent_22%,transparent_78%,var(--paper))] opacity-80" />
              </div>
            </div>
          ))}
        </div>
        <style>{reels
          .map(
            (reel, r) =>
              `@keyframes byo-reel-${r}{from{transform:translateY(0)}to{transform:translateY(${-(reel.items.length - 1) * ITEM_H}px)}}`,
          )
          .join("")}</style>
      </div>

      <div className={`mt-4 flex items-center justify-between rounded-2xl bg-brand-soft px-4 py-3 transition-opacity ${landed ? "opacity-100" : "opacity-0"}`}>
        <span className="font-bold">{title ? pick(title.title) : t("order.defaultTitle")}</span>
        <span className="font-bold text-brand-text">{money(price)}</span>
      </div>
    </Sheet>
  );
}
