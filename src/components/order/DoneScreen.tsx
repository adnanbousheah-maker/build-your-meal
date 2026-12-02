"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, ChefHat, PackageCheck, Share2, Smile } from "lucide-react";
import { useT } from "@/i18n";
import { useOrders } from "@/store/orders";
import { useDemo } from "@/store/demo";
import { useUi } from "@/lib/ui";
import { useCatalog } from "@/lib/catalog";
import { useMotionOk } from "@/lib/useMotionOk";
import { usePack } from "@/lib/packs";
import { renderShareCard, shareOrDownload } from "@/lib/shareCard";
import { resolveBurgerAsset, type ResolvedLayer } from "@/engine/pack";
import { burgerFacts, etaMinutes, ORDER_FLOW, matchPreset, type Order } from "@/engine/order";
import { stackBuilder } from "@/engine/catalog";
import { funTitle } from "@/engine/titles";
import { BurgerStack } from "@/components/pack/BurgerStack";
import { CustomerShell } from "./parts";

const CONFETTI = ["#C2410C", "#F5B301", "#16A34A", "#2563EB", "#E11D48", "#FFFFFF"];

function burst(host: HTMLElement, n = 70) {
  const w = host.clientWidth;
  for (let i = 0; i < n; i++) {
    const p = document.createElement("i");
    p.className = "byo-confetti";
    const x = (Math.random() - 0.5) * w * 1.1;
    const y = 120 + Math.random() * 520;
    p.style.cssText = `inset-inline-start:${w / 2}px;top:90px;background:${CONFETTI[i % CONFETTI.length]};--x:${x}px;--y:${y}px;--r:${Math.round(
      Math.random() * 720 - 360,
    )}deg;animation-delay:${Math.random() * 180}ms`;
    host.appendChild(p);
    setTimeout(() => p.remove(), 1700);
  }
}

export function DoneScreen() {
  const { t } = useT();
  const id = useOrders((s) => s.lastPlacedId);
  const order = useOrders((s) => s.orders.find((o) => o.id === id));
  if (!order) {
    return (
      <CustomerShell className="items-center justify-center gap-4 px-6 text-center">
        <p className="text-lg font-bold">{t("order.noOrder")}</p>
        <Link href="/order/" className="btn-primary">
          {t("order.startBuilding")}
        </Link>
      </CustomerShell>
    );
  }
  return <Done order={order} />;
}

function Done({ order }: { order: Order }) {
  const { t, pick, num, dir } = useT();
  const cat = useCatalog();
  const pack = usePack();
  const r = useDemo((s) => s.data.restaurant);
  const overrides = useDemo((s) => s.assetOverrides);
  const toast = useUi((s) => s.toast);
  const motionOk = useMotionOk();
  const host = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (motionOk && host.current) burst(host.current);
  }, [motionOk]);

  const burger = order.items.find((i) => i.type === "burger");
  const builder = cat ? stackBuilder(cat.data) : undefined;
  const title = cat && burger?.type === "burger" ? funTitle(cat, burger.state) : null;
  const facts = cat && burger?.type === "burger" ? burgerFacts(cat, burger.state) : null;
  const preset = cat && burger?.type === "burger" ? matchPreset(cat, burger.state) : undefined;
  const name =
    burger?.type === "burger" && burger.name ? burger.name : pick(preset?.name) || t("order.myBurger");
  const factsText = facts
    ? `${t("order.facts", { layers: facts.layers, cm: facts.cm })}${title ? ` · «${pick(title.title)}»` : ""}`
    : "";

  const share = async () => {
    if (!cat || !pack || burger?.type !== "burger" || sharing) return;
    setSharing(true);
    const keys = builder?.stage_asset ? [builder.stage_asset, ...burger.state.layers.map((l) => l.asset)] : burger.state.layers.map((l) => l.asset);
    const layers = keys.map((k) => resolveBurgerAsset(pack, k, overrides)).filter((l): l is ResolvedLayer => !!l);
    const css = getComputedStyle(document.documentElement);
    const blob = await renderShareCard({
      layers,
      canvasWidth: pack.canvas_width,
      brand: css.getPropertyValue("--brand").trim() || r.theme.primary,
      ink: r.theme.ink,
      paper: r.theme.paper,
      eyebrow: t("order.shareCard"),
      title: name,
      facts: factsText,
      footer: [pick(r.name), pick(r.branch)].filter(Boolean).join(" · "),
      orderLabel: `${t("order.orderNo")} ${num(order.number)}`,
      dir,
    });
    setSharing(false);
    if (!blob) return;
    const res = await shareOrDownload(blob, `burger-${order.number}.png`, t("order.shareText", { name: pick(r.name) }));
    if (res === "downloaded") toast(t("order.shareSaved"), "info");
  };

  return (
    <div className="min-h-dvh bg-brand text-brand-ink">
      <div ref={host} className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col items-center overflow-hidden px-5 pb-[calc(var(--safe-bottom)+24px)] pt-[calc(var(--safe-top)+44px)]">
        <div className="text-[15px] font-medium opacity-85">{t("order.doneArrived")}</div>
        <div dir="ltr" className="byo-pop text-[76px] font-bold leading-none" aria-label={`${t("order.orderNo")} ${order.number}`}>
          #{num(order.number)}
        </div>
        <div className="mt-1 text-[15px] opacity-85">{t("order.eta", { n: etaMinutes(order) })}</div>

        {/* Share card */}
        <div className="mt-6 flex w-full max-w-[310px] flex-col items-center rounded-[28px] bg-ink p-5 text-paper shadow-[0_20px_40px_rgb(0_0_0/0.3)]">
          <div className="text-xs font-bold text-gold">{t("order.shareCard")}</div>
          {burger?.type === "burger" && (
            <div className="mt-3 flex h-[190px] items-end">
              <BurgerStack layers={burger.state.layers.map((l) => l.asset)} stage={builder?.stage_asset} width={200} maxHeight={190} build breathe gapMs={160} />
            </div>
          )}
          <b className="mt-3 text-center text-2xl">{name}</b>
          <div className="mt-0.5 text-center text-[13px] text-paper/75">{factsText}</div>
          <div className="mt-4 text-xs text-paper/55">{[pick(r.name), pick(r.branch)].filter(Boolean).join(" · ")}</div>
        </div>

        <div className="mt-5 flex w-full gap-2.5">
          <button
            type="button"
            onClick={share}
            disabled={sharing}
            className="flex h-[54px] flex-1 items-center justify-center gap-2 rounded-full bg-paper text-base font-bold text-ink active:scale-[.97] disabled:opacity-70"
          >
            <Share2 size={19} aria-hidden="true" />
            {t("order.shareStory")}
          </button>
          <button
            type="button"
            onClick={() => trackRef.current?.scrollIntoView({ behavior: motionOk ? "smooth" : "auto" })}
            className="h-[54px] rounded-full border-2 border-paper px-5 text-[15px] font-bold active:scale-[.97]"
          >
            {t("order.track")}
          </button>
        </div>

        <div ref={trackRef} className="mt-5 w-full scroll-mt-6">
          <Tracker order={order} />
        </div>

        <Link href="/order/" className="mt-5 text-sm font-bold underline-offset-4 hover:underline">
          {t("order.orderAgain")}
        </Link>
      </div>
    </div>
  );
}

const STEPS = [
  { key: "new", icon: Check, label: "order.status_new" },
  { key: "preparing", icon: ChefHat, label: "order.status_preparing" },
  { key: "ready", icon: PackageCheck, label: "order.status_ready" },
  { key: "done", icon: Smile, label: "order.status_done" },
] as const;

/** Live order status (updates when the kitchen moves the order). */
function Tracker({ order }: { order: Order }) {
  const { t } = useT();
  const at = ORDER_FLOW.indexOf(order.status as (typeof ORDER_FLOW)[number]);
  if (order.status === "cancelled") {
    return <p className="rounded-2xl bg-black/15 p-4 text-center font-bold">{t("order.status_cancelled")}</p>;
  }
  return (
    <div className="rounded-[22px] bg-black/15 p-4" aria-live="polite">
      <ol className="flex flex-col gap-3">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          const done = i <= at;
          return (
            <li key={s.key} className={`flex items-center gap-3 transition-opacity ${done ? "opacity-100" : "opacity-45"}`}>
              <span className={`grid size-9 place-items-center rounded-full ${done ? "bg-paper text-ink" : "bg-white/15"} ${i === at ? "byo-pop" : ""}`}>
                <Icon size={18} aria-hidden="true" />
              </span>
              <span className={`text-[15px] ${i === at ? "font-bold" : "font-medium"}`}>{t(s.label)}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-xs opacity-75">{t("order.trackHint")}</p>
    </div>
  );
}
