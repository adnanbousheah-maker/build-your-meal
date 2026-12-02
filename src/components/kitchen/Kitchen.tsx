"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, BellOff, ChefHat, ChevronRight, ExternalLink, Flame, Maximize, Sparkles } from "lucide-react";
import { useT, type MessageKey } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useOrders } from "@/store/orders";
import { useCatalog } from "@/lib/catalog";
import { useMedia } from "@/lib/hooks";
import { newId } from "@/lib/id";
import { playDing, unlockAudio } from "@/lib/sound";
import type { Catalog } from "@/engine/catalog";
import { buildOrder, etaMinutes, kitchenTicket, type Order, type OrderMode, type OrderStatus } from "@/engine/order";
import { surpriseBurger } from "@/engine/surprise";
import { BrandMark } from "@/components/ui/BrandMark";

type Column = "new" | "preparing" | "ready";

const COLUMNS: { key: Column; title: MessageKey; empty: MessageKey; dot: string }[] = [
  { key: "new", title: "kitchen.colNew", empty: "kitchen.emptyNew", dot: "#F97316" },
  { key: "preparing", title: "kitchen.colPreparing", empty: "kitchen.emptyPreparing", dot: "#F5B301" },
  { key: "ready", title: "kitchen.colReady", empty: "kitchen.emptyReady", dot: "#22C55E" },
];

const MODE_LABEL: Record<OrderMode, MessageKey> = {
  pickup: "kitchen.modePickup",
  dine_in: "kitchen.modeDineIn",
  delivery: "kitchen.modeDelivery",
};

const LATE_AFTER_MIN = 12;

function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/** Kitchen board (tablet first): new → preparing → ready, tap to advance. */
export function Kitchen() {
  const { t, pick, num, locale } = useT();
  const cat = useCatalog();
  const r = useDemo((s) => s.data.restaurant);
  const soundPref = useDemo((s) => s.prefs.sound);
  const setPrefs = useDemo((s) => s.setPrefs);
  const orders = useOrders((s) => s.orders);
  const place = useOrders((s) => s.place);
  const nextNumber = useOrders((s) => s.nextNumber);
  const wide = useMedia("(min-width: 900px)");
  const now = useNow(15_000);
  const [tab, setTab] = useState<Column>("new");
  const [soundReady, setSoundReady] = useState(false);
  const [flash, setFlash] = useState<number | null>(null);

  const live = useMemo(
    () =>
      orders
        .filter((o) => o.source === "demo" && (o.status === "new" || o.status === "preparing" || o.status === "ready"))
        .sort((a, b) => a.created_at - b.created_at),
    [orders],
  );
  const today = startOfToday();
  const todays = orders.filter((o) => o.source === "demo" && o.created_at >= today);
  const doneToday = todays.filter((o) => o.status === "done").length;
  const preps = todays
    .map((o) => (o.status_at.preparing && o.status_at.ready ? o.status_at.ready - o.status_at.preparing : null))
    .filter((x): x is number => x !== null);
  const avgPrep = preps.length ? Math.max(1, Math.round(preps.reduce((a, b) => a + b, 0) / preps.length / 60_000)) : null;

  // New order → ding + flash (not for orders already here when the board opened).
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    const ids = new Set(live.filter((o) => o.status === "new").map((o) => o.id));
    if (seen.current) {
      const fresh = live.find((o) => o.status === "new" && !seen.current!.has(o.id));
      if (fresh) {
        setFlash(fresh.number);
        if (soundPref && soundReady) playDing();
        navigator.vibrate?.([60, 40, 60]);
        setTimeout(() => setFlash(null), 2400);
      }
    }
    seen.current = new Set([...(seen.current ?? []), ...ids]);
  }, [live, soundPref, soundReady]);

  const enableSound = () => {
    unlockAudio();
    setSoundReady(true);
    if (!soundPref) setPrefs({ sound: true });
    playDing();
  };

  const testOrder = () => {
    if (!cat) return;
    const state = surpriseBurger(cat, Math.floor(Math.random() * 1e9));
    const side = cat.data.sides[Math.floor(Math.random() * cat.data.sides.length)];
    const modes: OrderMode[] = ["pickup", "dine_in", "delivery"];
    const names = locale === "ar" ? ["سند", "ليلى", "عمر", "رهف", "يزن", "نور"] : ["Sam", "Layla", "Omar", "Rahaf", "Yazan", "Noor"];
    const res = buildOrder(cat, {
      id: newId(),
      number: nextNumber,
      now: Date.now(),
      mode: modes[Math.floor(Math.random() * 3)]!,
      customer: names[Math.floor(Math.random() * names.length)]!,
      items: [
        { id: newId(), type: "burger", state, qty: 1, combo: Math.random() < 0.4 ? (cat.data.combos[0]?.key ?? null) : null },
        ...(side && Math.random() < 0.6 ? [{ id: newId(), type: "side" as const, key: side.key, qty: 1 }] : []),
      ],
    });
    if (res.ok) place(res.order);
  };

  const clock = new Intl.DateTimeFormat(locale === "ar" ? "ar-JO-u-nu-arab" : "en-JO", { hour: "numeric", minute: "2-digit" }).format(now);

  return (
    <div className="min-h-dvh bg-[#0F0D0C] text-night-text">
      <div className="mx-auto flex min-h-dvh max-w-[1400px] flex-col gap-3.5 px-4 pb-[calc(var(--safe-bottom)+16px)] pt-[calc(var(--safe-top)+14px)] lg:px-5">
        {/* Header */}
        <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link href="/" aria-label={t("kitchen.back")} className="grid size-11 place-items-center rounded-full bg-night-2 active:scale-95">
            <ChevronRight size={20} className="rotate-180 rtl:rotate-0" aria-hidden="true" />
          </Link>
          <BrandMark size={38} />
          <h1 className="text-xl font-bold lg:text-2xl">
            {t("kitchen.title")} · {pick(r.name)} {pick(r.branch)}
          </h1>
          <span className="flex items-center gap-1.5 rounded-full bg-[#14532D] px-3 py-1 text-sm font-bold text-[#86EFAC]">
            <i className="size-2 animate-pulse rounded-full bg-ok-soft" aria-hidden="true" />
            {t("kitchen.live")}
          </span>
          <span className="ms-auto hidden text-[15px] text-night-muted md:inline">
            {avgPrep ? t("kitchen.avgPrep", { n: avgPrep }) : t("kitchen.avgPrepNone")} · {t("kitchen.doneToday", { n: doneToday })}
          </span>
          <b className="text-xl tabular-nums lg:text-2xl">{clock}</b>
        </header>

        {/* Tools */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={soundReady && soundPref ? () => setPrefs({ sound: false }) : enableSound}
            className={`flex h-11 items-center gap-2 rounded-full px-4 text-sm font-bold active:scale-95 ${
              soundReady && soundPref ? "bg-night-2 text-night-text" : "byo-glow bg-gold text-night"
            }`}
          >
            {soundReady && soundPref ? <Bell size={17} aria-hidden="true" /> : <BellOff size={17} aria-hidden="true" />}
            {soundReady && soundPref ? t("kitchen.soundOn") : t("kitchen.soundOff")}
          </button>
          <button type="button" onClick={testOrder} className="flex h-11 items-center gap-2 rounded-full bg-night-2 px-4 text-sm font-bold active:scale-95">
            <Sparkles size={17} aria-hidden="true" />
            {t("kitchen.testOrder")}
          </button>
          <a
            href="/order/"
            target="_blank"
            rel="noopener"
            className="flex h-11 items-center gap-2 rounded-full bg-night-2 px-4 text-sm font-bold active:scale-95"
          >
            <ExternalLink size={17} aria-hidden="true" />
            {t("kitchen.openCustomer")}
          </a>
          <button
            type="button"
            onClick={() => void document.documentElement.requestFullscreen?.().catch(() => undefined)}
            className="hidden h-11 items-center gap-2 rounded-full bg-night-2 px-4 text-sm font-bold active:scale-95 md:flex"
          >
            <Maximize size={17} aria-hidden="true" />
            {t("kitchen.fullscreen")}
          </button>
          <span className="text-xs text-night-muted">{t("kitchen.hint")}</span>
        </div>

        {flash !== null && (
          <div className="byo-toast fixed inset-x-0 top-[calc(var(--safe-top)+12px)] z-50 mx-auto flex w-fit items-center gap-2 rounded-full bg-[#F97316] px-5 py-3 text-lg font-bold text-night shadow-2xl" role="status">
            <Flame size={22} aria-hidden="true" />
            {t("kitchen.newOrder", { n: num(flash) })}
          </div>
        )}

        {/* Narrow screens: one column at a time */}
        {!wide && (
          <div className="grid grid-cols-3 gap-1 rounded-2xl bg-night p-1" role="tablist">
            {COLUMNS.map((c) => {
              const n = live.filter((o) => o.status === c.key).length;
              return (
                <button
                  key={c.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === c.key}
                  onClick={() => setTab(c.key)}
                  className={`flex h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-bold ${tab === c.key ? "bg-night-3" : "text-night-muted"}`}
                >
                  <i className="size-2.5 rounded-full" style={{ background: c.dot }} aria-hidden="true" />
                  {t(c.title)} <span className="tabular-nums">{num(n)}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className={`grid min-h-0 flex-1 gap-3.5 ${wide ? "grid-cols-3" : "grid-cols-1"}`}>
          {COLUMNS.filter((c) => wide || c.key === tab).map((c) => {
            const list = live.filter((o) => o.status === c.key);
            return (
              <section key={c.key} className="flex min-h-[60dvh] flex-col gap-3 rounded-[22px] bg-night p-3.5" aria-label={t(c.title)}>
                {wide && (
                  <div className="flex items-center gap-2">
                    <i className="size-3 rounded-full" style={{ background: c.dot }} aria-hidden="true" />
                    <b className="text-lg">{t(c.title)}</b>
                    <span className="rounded-[10px] px-2.5 font-bold text-night tabular-nums" style={{ background: c.dot }}>
                      {num(list.length)}
                    </span>
                  </div>
                )}
                {list.length === 0 && (
                  <div className="grid flex-1 place-items-center text-center text-night-muted">
                    <div className="flex flex-col items-center gap-2">
                      <ChefHat size={36} className="opacity-50" aria-hidden="true" />
                      {t(c.empty)}
                    </div>
                  </div>
                )}
                {cat &&
                  list.map((o, i) => (
                    <Ticket key={o.id} cat={cat} order={o} now={now} expanded={c.key === "new" ? i === 0 : c.key === "preparing"} fresh={flash === o.number} />
                  ))}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Ticket({ cat, order, now, expanded: initial, fresh }: { cat: Catalog; order: Order; now: number; expanded: boolean; fresh: boolean }) {
  const { t, pick, num } = useT();
  const advance = useOrders((s) => s.advance);
  const [open, setOpen] = useState(initial);
  // Re-open when this ticket becomes the first new order (state from props).
  const [prevInitial, setPrevInitial] = useState(initial);
  if (prevInitial !== initial) {
    setPrevInitial(initial);
    setOpen(initial);
  }

  const lines = kitchenTicket(cat, order);
  const since = order.status_at[order.status as OrderStatus] ?? order.created_at;
  const age = Math.floor((now - order.created_at) / 60_000);
  const late = order.status !== "ready" && age >= LATE_AFTER_MIN;
  const eta = etaMinutes(order);
  const elapsedInStep = Math.max(0, (now - since) / 60_000);

  const name = (l: (typeof lines)[number]) => (l.customName ? `«${l.customName}»` : l.custom ? t("kitchen.custom") : pick(l.title));
  const summary = lines.map((l) => `${name(l)}${l.qty > 1 ? ` × ${num(l.qty)}` : ""}`).join(" · ");
  const who = [t(MODE_LABEL[order.mode]), order.customer || t("kitchen.guest")].join(" · ");

  const action =
    order.status === "new"
      ? { label: t("kitchen.start"), cls: "bg-night text-white" }
      : order.status === "preparing"
        ? { label: t("kitchen.ready"), cls: "bg-gold text-night" }
        : { label: t("kitchen.handed"), cls: "bg-ok-soft text-[#052E16]" };

  const light = open && order.status === "new";
  const card =
    order.status === "ready"
      ? "bg-[#14532D] text-white"
      : light
        ? "bg-night-text text-night shadow-[0_0_0_4px_rgb(249_115_22/0.4)]"
        : "bg-night-2 text-night-text";

  return (
    <article className={`rounded-[18px] p-3.5 ${card} ${late ? "shadow-[inset_0_0_0_2px_#EF4444]" : ""} ${fresh ? "byo-pop" : ""}`}>
      <button type="button" onClick={() => setOpen((v) => !v)} className="block w-full text-start" aria-expanded={open}>
        <div className="flex items-baseline gap-2">
          <b className="text-[28px] leading-none tabular-nums" dir="ltr">
            #{num(order.number)}
          </b>
          <span className={`text-sm ${light ? "text-[#78716C]" : order.status === "ready" ? "text-[#BBF7D0]" : "text-night-muted"}`}>{who}</span>
          <b className={`ms-auto text-sm ${late ? "text-[#F87171]" : light ? "text-brand" : "text-night-muted"}`}>
            {age < 1 ? t("kitchen.now") : late ? t("kitchen.late", { n: age }) : t("kitchen.minutes", { n: age })}
          </b>
        </div>
        {!open && <div className="mt-1 line-clamp-2 text-[15px] font-bold">{summary}</div>}
      </button>

      {open && (
        <div className="mt-2 flex flex-col gap-2">
          {lines.map((l) => (
            <div key={l.id}>
              <div className="flex flex-wrap items-center gap-1.5 text-base font-bold">
                {name(l)}
                {l.qty > 1 && <span className="rounded-md bg-brand px-1.5 text-sm text-brand-ink">{t("kitchen.qty", { n: l.qty })}</span>}
                {l.combo && <span className="rounded-md bg-gold/25 px-1.5 text-xs">{t("kitchen.meal")}</span>}
              </div>
              {l.layers.length > 0 && (
                <p className={`text-sm leading-relaxed ${light ? "text-night-3" : "opacity-80"}`} title={t("kitchen.build")}>
                  {[...l.layers]
                    .reverse()
                    .map((x) => `${pick(x.name)}${x.qty > 1 ? ` ×${num(x.qty)}` : ""}`)
                    .join(" ↑ ")}
                </p>
              )}
              {l.doneness && (
                <span className="mt-1 inline-block rounded-md bg-[#FEE2E2] px-2 text-[13px] font-bold text-[#B91C1C]">
                  {t("kitchen.doneness", { d: pick(l.doneness) })}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {order.status === "preparing" && (
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-night-3">
          <div
            className="h-full origin-[var(--o)] rounded-full transition-transform duration-1000 [--o:left] rtl:[--o:right]"
            style={{ transform: `scaleX(${Math.min(1, elapsedInStep / eta)})`, background: late ? "#EF4444" : "#F5B301" }}
          />
        </div>
      )}

      {(open || order.status !== "new") && (
        <button
          type="button"
          onClick={() => advance(order.id)}
          className={`mt-2.5 h-12 w-full rounded-[14px] text-base font-bold active:scale-[.98] ${action.cls}`}
        >
          {action.label}
        </button>
      )}
    </article>
  );
}
