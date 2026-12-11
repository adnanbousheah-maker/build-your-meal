"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CupSoda, Minus, Plus, ShoppingBag, Trash2, Utensils } from "lucide-react";
import { useT } from "@/i18n";
import { useCart, type BurgerItem, type CustomerItem } from "@/store/cart";
import { useOrders } from "@/store/orders";
import { useUi } from "@/lib/ui";
import { useCatalog } from "@/lib/catalog";
import { newId } from "@/lib/id";
import { playCoin } from "@/lib/sound";
import { useDemo } from "@/store/demo";
import type { Catalog } from "@/engine/catalog";
import { stackBuilder } from "@/engine/catalog";
import { priceCart, priceItem } from "@/engine/pricing";
import { buildOrder, ingredientLines, matchPreset, type OrderMode } from "@/engine/order";
import { validateBurger } from "@/engine/stack";
import { cleanCustomerText } from "@/engine/text";
import { evaluateUpsells } from "@/engine/upsell";
import { BurgerStack } from "@/components/pack/BurgerStack";
import { BackButton, CustomerShell, useToastOffset } from "./parts";

const MODES: { key: OrderMode; label: "order.modePickup" | "order.modeDineIn" | "order.modeDelivery" }[] = [
  { key: "pickup", label: "order.modePickup" },
  { key: "dine_in", label: "order.modeDineIn" },
  { key: "delivery", label: "order.modeDelivery" },
];

export function CartScreen() {
  const { t, pick, money } = useT();
  const router = useRouter();
  const cat = useCatalog();
  const items = useCart((s) => s.items);
  const mode = useCart((s) => s.mode);
  const customer = useCart((s) => s.customer);
  const setMode = useCart((s) => s.setMode);
  const setCustomer = useCart((s) => s.setCustomer);
  const setCombo = useCart((s) => s.setCombo);
  const addSide = useCart((s) => s.addSide);
  const clear = useCart((s) => s.clear);
  const place = useOrders((s) => s.place);
  const nextNumber = useOrders((s) => s.nextNumber);
  const sound = useDemo((s) => s.prefs.sound);
  const toast = useUi((s) => s.toast);
  const [placing, setPlacing] = useState(false);
  useToastOffset(104);

  const totals = useMemo(() => (cat ? priceCart(cat, items) : null), [cat, items]);
  if (!cat || !totals) return <div className="min-h-dvh bg-paper" />;

  const builder = stackBuilder(cat.data);
  const combo = cat.data.combos[0];
  const noMeal = items.find((i): i is BurgerItem => i.type === "burger" && !i.combo);
  const freeOffer =
    mode === "delivery"
      ? evaluateUpsells(cat, { type: "cart_changed" }, {
          vars: { subtotal: totals.subtotal, free_delivery_threshold: cat.data.restaurant.free_delivery_threshold },
        })[0]
      : undefined;
  const threshold = cat.data.restaurant.free_delivery_threshold;

  const placeOrder = () => {
    if (placing) return;
    const bad = items.find((i) => i.type === "burger" && builder && validateBurger(cat, builder, i.state).length > 0);
    if (bad) {
      toast(t("order.invalidItem"), "bad");
      return;
    }
    const r = buildOrder(cat, { id: newId(), number: nextNumber, now: Date.now(), mode, customer, items });
    if (!r.ok) {
      toast(t("order.invalidItem"), "bad");
      return;
    }
    setPlacing(true);
    place(r.order);
    if (sound) playCoin();
    clear();
    router.push("/order/done/");
  };

  return (
    <CustomerShell className="pb-[calc(var(--safe-bottom)+110px)]">
      <header className="flex items-center gap-3 px-4 pb-3">
        <BackButton href="/order/" label={t("common.back")} />
        <h1 className="text-xl font-bold">{t("order.cartTitle")}</h1>
      </header>

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 pb-20 text-center">
          <div className="byo-pop grid size-24 place-items-center rounded-[30px] bg-brand-soft text-brand-text">
            <ShoppingBag size={42} aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold">{t("order.cartEmpty")}</h2>
          <p className="text-muted">{t("order.cartEmptyHint")}</p>
          <Link href="/order/" className="btn-primary mt-2">
            {t("order.startBuilding")}
          </Link>
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-2.5 px-4">
            {items.map((it) => (
              <CartRow key={it.id} cat={cat} item={it} />
            ))}
          </ul>

          <div className="px-4 pt-2.5">
            <Link href="/order/" className="flex h-12 items-center justify-center gap-2 rounded-full border-2 border-dashed border-ink/15 text-sm font-bold text-ink/80">
              <Plus size={16} aria-hidden="true" />
              {t("order.anotherBurger")}
            </Link>
          </div>

          {/* Make it a meal */}
          {combo && noMeal && (
            <section className="relative mx-4 mt-3.5 overflow-hidden rounded-[22px] bg-ink p-4 text-paper">
              {combo.saves > 0 && <div className="text-xs font-bold text-gold">{t("order.mealSaves", { saves: money(combo.saves) })}</div>}
              <b className="mt-0.5 block text-lg">{t("order.mealUpsellTitle")}</b>
              <p className="max-w-[70%] text-[13px] text-paper/75">
                {t("order.mealUpsellBody", { combo: pick(combo.name), price: money(combo.price) })}
              </p>
              <button
                type="button"
                onClick={() => setCombo(noMeal.id, combo.key)}
                className="mt-3 h-11 rounded-full bg-brand px-5 text-[15px] font-bold text-brand-ink active:scale-95"
              >
                {t("order.addIt")}
              </button>
              {/* A meal = fries + a soft drink: a drink cup reads clearly at this size. */}
              <CupSoda size={76} strokeWidth={1.6} className="absolute bottom-4 end-5 -rotate-6 text-gold/85" aria-hidden="true" />
            </section>
          )}

          {/* Sides */}
          {cat.data.sides.length > 0 && (
            <section className="px-4 pt-4">
              <h2 className="px-1 pb-2 text-sm font-bold text-muted">{t("order.sidesTitle")}</h2>
              <div className="no-scrollbar flex gap-2 overflow-x-auto">
                {cat.data.sides.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => {
                      addSide(s.key);
                      toast(t("order.sideAdded", { name: pick(s.name) }));
                    }}
                    className={`flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-bold active:scale-95 ${
                      freeOffer?.rule.offer.value === s.key ? "bg-brand text-brand-ink" : "bg-white ring-1 ring-line"
                    }`}
                  >
                    <Plus size={15} aria-hidden="true" />
                    {pick(s.name)}
                    <span className="text-xs font-medium opacity-75">{money(s.price)}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Mode */}
          <div className="mx-4 mt-4 grid grid-cols-3 gap-1 rounded-2xl bg-ink/5 p-1" role="radiogroup">
            {MODES.map((m) => (
              <button
                key={m.key}
                type="button"
                role="radio"
                aria-checked={mode === m.key}
                onClick={() => setMode(m.key)}
                className={`h-11 rounded-xl text-sm ${mode === m.key ? "bg-ink font-bold text-paper" : "font-medium text-ink"}`}
              >
                {t(m.label)}
              </button>
            ))}
          </div>

          {/* Totals */}
          <div className="mx-5 mt-4 flex flex-col gap-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted">{t("order.subtotal")}</span>
              <span key={totals.subtotal} className="byo-tick font-bold">
                {money(totals.subtotal)}
              </span>
            </div>
            {mode === "delivery" && threshold > 0 && (
              <>
                <div className="flex justify-between">
                  <span className="text-muted">
                    {totals.freeDelivery ? t("order.freeDelivery") : t("order.toFree", { amount: money(totals.toFreeDelivery) })}
                  </span>
                  {!totals.freeDelivery && freeOffer && <span className="font-bold text-ok">{t("order.almost")}</span>}
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-ink/8">
                  <div
                    className="h-full origin-[var(--origin)] rounded-full bg-ok transition-transform duration-500 [--origin:left] rtl:[--origin:right]"
                    style={{ transform: `scaleX(${Math.min(1, totals.subtotal / threshold)})` }}
                  />
                </div>
              </>
            )}
          </div>

          {/* Name */}
          <label className="mx-4 mt-4 block">
            <span className="label">{t("order.yourName")}</span>
            <input
              className="field"
              value={customer}
              maxLength={24}
              autoComplete="given-name"
              placeholder={t("order.yourNamePh")}
              onChange={(e) => setCustomer(e.target.value)}
              onBlur={(e) => setCustomer(cleanCustomerText(e.target.value))}
            />
          </label>
          <p className="mx-5 mt-3 text-center text-xs text-muted">{t("order.payAtCounter")}</p>

          <div className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-md bg-[linear-gradient(transparent,var(--paper)_28%)] px-4 pb-[calc(var(--safe-bottom)+14px)] pt-6">
            <button
              type="button"
              onClick={placeOrder}
              disabled={placing}
              className="flex h-14 w-full items-center justify-between rounded-full bg-brand pe-2 ps-5 text-[17px] font-bold text-brand-ink shadow-lg active:scale-[.98] disabled:opacity-70"
            >
              <span>{t("order.placeOrder")}</span>
              <span className="flex h-11 items-center rounded-full bg-white/15 px-4">{money(totals.subtotal)}</span>
            </button>
          </div>
        </>
      )}
    </CustomerShell>
  );
}

function CartRow({ cat, item }: { cat: Catalog; item: CustomerItem }) {
  const { t, pick, money, num } = useT();
  const router = useRouter();
  const setQty = useCart((s) => s.setQty);
  const startDraft = useCart((s) => s.startDraft);
  const priced = priceItem(cat, item);

  let title = "";
  let desc = "";
  let thumb: React.ReactNode = null;
  if (item.type === "burger") {
    const preset = matchPreset(cat, item.state);
    title = item.name ? `«${item.name}»` : pick(preset?.name ?? stackBuilder(cat.data)?.name);
    desc = ingredientLines(cat, item.state)
      .map((l) => `${pick(l.name)}${l.qty > 1 ? ` ×${num(l.qty)}` : ""}`)
      .join(" · ");
    thumb = <BurgerStack layers={item.state.layers.map((l) => l.asset)} width={76} maxHeight={74} />;
  } else {
    const side = cat.data.sides.find((s) => s.key === item.key);
    title = pick(side?.name);
    thumb = <Utensils size={30} className="text-brand-text" aria-hidden="true" />;
  }
  const combo = item.type === "burger" && item.combo ? cat.data.combos.find((c) => c.key === item.combo) : undefined;

  return (
    <li className="card flex items-center gap-3 p-3">
      <div className="grid h-[84px] w-[92px] shrink-0 place-items-center rounded-2xl bg-brand-soft">{thumb}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <b className="line-clamp-1 text-[15px]">{title}</b>
          <b key={priced.total} className="byo-tick shrink-0 text-[15px]">
            {money(priced.total)}
          </b>
        </div>
        {desc && <div className="line-clamp-2 text-xs leading-relaxed text-muted">{desc}</div>}
        {combo && (
          <span className="mt-1 inline-flex rounded-full bg-gold/20 px-2 py-0.5 text-[11px] font-bold text-ink">
            {t("order.withMeal")} · {pick(combo.name)}
          </span>
        )}
        <div className="mt-1.5 flex items-center justify-between gap-2">
          {item.type === "burger" ? (
            <button
              type="button"
              className="h-9 whitespace-nowrap text-[13px] font-bold text-brand-text"
              onClick={() => {
                startDraft(item.state, "edit", { editingId: item.id, name: item.name, combo: item.combo ?? null });
                router.push("/order/build/");
              }}
            >
              {t("order.editBuild")}
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={item.qty === 1 ? t("order.removeItem") : t("order.decrease")}
              onClick={() => setQty(item.id, item.qty - 1)}
              className="grid size-9 place-items-center rounded-full border-[1.5px] border-ink/15 bg-white active:scale-90"
            >
              {item.qty === 1 ? <Trash2 size={15} aria-hidden="true" /> : <Minus size={15} aria-hidden="true" />}
            </button>
            <b className="w-6 text-center">{num(item.qty)}</b>
            <button
              type="button"
              aria-label={t("order.increase")}
              onClick={() => setQty(item.id, item.qty + 1)}
              className="grid size-9 place-items-center rounded-full bg-ink text-paper active:scale-90"
            >
              <Plus size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}
