"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ChevronLeft, Dices, Plus } from "lucide-react";
import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useCart, cartCount } from "@/store/cart";
import { useUi } from "@/lib/ui";
import { useCatalog } from "@/lib/catalog";
import { stackBuilder } from "@/engine/catalog";
import { defaultBurger, fromLayers } from "@/engine/stack";
import { presetPrice, priceCart } from "@/engine/pricing";
import { BurgerStack } from "@/components/pack/BurgerStack";
import { CustomerHeader, CustomerShell, useToastOffset } from "./parts";
import { SurpriseSheet } from "./SurpriseSheet";

/** Customer home: build, surprise, the most-ordered presets and sides. */
export function OrderHome() {
  const { t, pick, money } = useT();
  const router = useRouter();
  const cat = useCatalog();
  const data = useDemo((s) => s.data);
  const startDraft = useCart((s) => s.startDraft);
  const addSide = useCart((s) => s.addSide);
  const items = useCart((s) => s.items);
  const toast = useUi((s) => s.toast);
  const [surprise, setSurprise] = useState(false);
  useToastOffset(items.length ? 96 : 16);

  const builder = stackBuilder(data);
  const presets = data.presets.filter((p) => p.builder === builder?.key);
  const hero = presets.find((p) => p.badge) ?? presets[0];
  const visible = data.ingredients.filter((i) => !i.hidden).length;
  const total = useMemo(() => (cat ? priceCart(cat, items).subtotal : 0), [cat, items]);
  const count = cartCount(items);

  const startNew = () => {
    if (!cat || !builder) return;
    startDraft(defaultBurger(cat, builder), "new");
    router.push("/order/build/");
  };
  const openPreset = (layers: string[]) => {
    if (!builder) return;
    startDraft(fromLayers(layers, builder.key), "preset");
    router.push("/order/build/");
  };

  return (
    <CustomerShell className="pb-[calc(var(--safe-bottom)+24px)]">
      <CustomerHeader />

      {/* Hero */}
      <section className="relative mx-4 mt-1 flex min-h-[300px] flex-col overflow-hidden rounded-[28px] bg-ink px-5 pb-5 pt-5 text-paper">
        <div
          className="pointer-events-none absolute -bottom-24 -end-20 size-72 rounded-full opacity-40 blur-3xl"
          style={{ background: "var(--brand)" }}
          aria-hidden="true"
        />
        <div className="relative max-w-[62%]">
          <div className="text-[13px] font-bold text-gold">{t("order.homeEyebrow")}</div>
          <h1 className="mt-1.5 text-[32px] font-bold leading-[1.1]">
            {t("order.homeTitle")
              .split("\n")
              .map((l) => (
                <span key={l} className="block">
                  {l}
                </span>
              ))}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-paper/75">{t("order.homeSub")}</p>
        </div>
        <div className="relative mt-auto flex items-end justify-between gap-2 pt-3">
          <button type="button" onClick={startNew} className="btn-primary h-12 shrink-0 px-6">
            {t("order.startBuilding")}
            <ChevronLeft size={18} className="rotate-180 rtl:rotate-0" aria-hidden="true" />
          </button>
          {hero && builder && (
            <div className="pointer-events-none -mb-1 -me-1">
              <BurgerStack layers={hero.layers} stage={builder.stage_asset} width={150} maxHeight={170} build breathe gapMs={200} />
            </div>
          )}
        </div>
      </section>

      {/* Build / Surprise */}
      <div className="grid grid-cols-2 gap-3 px-4 pt-3.5">
        <button type="button" onClick={startNew} className="card flex flex-col items-start gap-1.5 p-3.5 text-start active:scale-[.98]">
          {hero && (
            <span className="grid h-[74px] w-full place-items-center">
              <BurgerStack layers={hero.layers} width={96} maxHeight={74} />
            </span>
          )}
          <b className="text-base">{t("order.buildCard")}</b>
          <span className="text-xs text-muted">
            {t("order.buildCardHint", { n: visible, price: money(builder?.base_price ?? 0) })}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setSurprise(true)}
          className="flex flex-col items-start gap-1.5 rounded-[22px] border-2 border-dashed border-brand bg-brand-soft p-3.5 text-start text-brand-text active:scale-[.98]"
        >
          <span className="grid h-[74px] w-full place-items-center">
            <span className="byo-wiggle grid size-16 place-items-center rounded-2xl bg-brand text-brand-ink">
              <Dices size={34} aria-hidden="true" />
            </span>
          </span>
          <b className="text-base text-ink">{t("order.surpriseCard")}</b>
          <span className="text-xs">{t("order.surpriseCardHint")}</span>
        </button>
      </div>

      {/* Most ordered */}
      {presets.length > 0 && (
        <section className="pt-4" aria-labelledby="popular">
          <div className="flex items-baseline justify-between px-5 pb-2">
            <h2 id="popular" className="text-[17px] font-bold">
              {t("order.popular")}
            </h2>
            <span className="text-[13px] font-bold text-brand-text">{t("order.popularHint")}</span>
          </div>
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto px-4 pb-1">
            {presets.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => openPreset(p.layers)}
                className="flex w-[31%] min-w-[108px] shrink-0 flex-col items-center gap-1 rounded-[18px] bg-white p-2.5 text-center shadow-[0_3px_10px_rgb(42_26_18/0.06)] active:scale-[.97]"
              >
                <span className="grid h-[64px] place-items-end">
                  <BurgerStack layers={p.layers} width={78} maxHeight={64} />
                </span>
                <span className="text-sm font-bold leading-tight">{pick(p.name)}</span>
                <span className="text-xs text-muted">{cat ? money(presetPrice(cat, p.layers, p.builder)) : "…"}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Sides */}
      {data.sides.length > 0 && (
        <section className="px-4 pt-4" aria-labelledby="sides">
          <h2 id="sides" className="px-1 pb-2 text-[17px] font-bold">
            {t("order.sides")}
          </h2>
          <ul className="card divide-y divide-line px-3">
            {data.sides.map((s) => (
              <li key={s.key} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{pick(s.name)}</div>
                  <div className="text-xs text-muted">{money(s.price)}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    addSide(s.key);
                    toast(t("order.sideAdded", { name: pick(s.name) }));
                  }}
                  aria-label={`${t("order.add")} ${pick(s.name)}`}
                  className="grid size-11 place-items-center rounded-full bg-ink text-paper active:scale-90"
                >
                  <Plus size={20} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Cart bar */}
      {count > 0 && (
        <div className="pointer-events-none sticky bottom-0 mt-auto px-4 pb-[calc(var(--safe-bottom)+12px)] pt-6">
          <button
            type="button"
            onClick={() => router.push("/order/cart/")}
            className="byo-toast pointer-events-auto flex h-14 w-full items-center justify-between rounded-full bg-ink pe-2 ps-5 text-base font-bold text-paper shadow-xl active:scale-[.98]"
          >
            <span>
              {t("order.viewCart")} · {t("order.inCart", { n: count })}
            </span>
            <span key={total} className="byo-tick flex h-11 items-center rounded-full bg-white/12 px-4">
              {money(total)}
            </span>
          </button>
        </div>
      )}

      <SurpriseSheet open={surprise} onClose={() => setSurprise(false)} />
    </CustomerShell>
  );
}
