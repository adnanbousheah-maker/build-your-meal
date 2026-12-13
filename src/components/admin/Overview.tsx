"use client";

import { useMemo, useState } from "react";
import { ChefHat, TrendingDown, TrendingUp } from "lucide-react";
import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useOrders } from "@/store/orders";
import { useTraining } from "@/store/training";
import { useCatalog } from "@/lib/catalog";
import { dashboardStats } from "@/engine/stats";
import { kitchenTicket, type OrderStatus } from "@/engine/order";
import { readiness, recipeProgress } from "@/engine/training/progress";
import { Panel } from "./ui";

const STATUS_STYLE: Record<OrderStatus, string> = {
  new: "bg-[#F97316]/15 text-[#C2410C]",
  preparing: "bg-gold/20 text-[#92400E]",
  ready: "bg-ok/15 text-ok",
  done: "bg-ink/6 text-muted",
  cancelled: "bg-bad/10 text-bad",
};

/** Manager overview: the numbers an owner checks first, from orders + training. */
export function Overview() {
  const { t, pick, num, money, locale } = useT();
  const cat = useCatalog();
  const orders = useOrders((s) => s.orders);
  const attempts = useTraining((s) => s.attempts);
  const staff = useDemo((s) => s.data.staff);
  const [now] = useState(() => Date.now());
  const tz = useMemo(() => new Date(now).getTimezoneOffset(), [now]);
  const stats = useMemo(() => (cat ? dashboardStats(cat, orders, now, tz) : null), [cat, orders, now, tz]);
  const ready = useMemo(() => (cat ? staff.map((s) => ({ s, r: readiness(cat.data.training, s, attempts) })) : []), [cat, staff, attempts]);

  if (!cat || !stats) return null;
  const training = cat.data.training;

  const dayNames = t("admin.dayNames").split(",");
  const dayName = dayNames[new Date(now).getDay()] ?? "";
  // Before the first order of the day the numbers come from the last day that had orders.
  const last = stats.lastDay;
  const shown = last ?? stats.today;
  // A weekday name is clear for the past week; older than that it needs the date.
  const lastNoon = last ? new Date(last.start + 12 * 3_600_000) : null;
  const lastName = !lastNoon
    ? ""
    : last!.daysAgo < 7
      ? (dayNames[lastNoon.getDay()] ?? "")
      : new Intl.DateTimeFormat(locale === "ar" ? "ar-JO-u-nu-arab" : "en-JO", { day: "numeric", month: "long" }).format(lastNoon);
  const yesterday = last?.daysAgo === 1;
  const pctText = (ratio: number) => `${ratio >= 0 ? "+" : "−"}${num(Math.abs(Math.round(ratio * 100)))}٪`.replace("٪", locale === "ar" ? "٪" : "%");
  const percent = (ratio: number) => `${num(Math.round(ratio * 100))}${locale === "ar" ? "٪" : "%"}`;

  const headline = last
    ? yesterday
      ? t("admin.headlineYesterday")
      : t("admin.headlineLastDay", { day: lastName })
    : stats.today.orders === 0
      ? t("admin.headlineEmpty")
      : stats.doubleLift > 0.05
        ? t("admin.headline", { n: stats.today.orders, name: t("admin.double"), p: Math.round(stats.doubleLift * 100) })
        : t("admin.headlineQuiet", { n: stats.today.orders });

  const weekAgoOrders = last ? last.lastWeekOrders : stats.lastWeek.orders;
  const ordersDelta = weekAgoOrders ? shown.orders / weekAgoOrders - 1 : 0;
  const ticketDelta = shown.orders ? shown.avgTicket - stats.avgTicket14 : 0;
  const staffPct = ready.length ? Math.round(ready.reduce((n, x) => n + x.r.percent, 0) / ready.length) : 0;
  // The recipe most staff still haven't mastered.
  const gaps = new Map<string, number>();
  for (const { r } of ready) for (const p of r.recipes) if (!p.mastered) gaps.set(p.recipe, (gaps.get(p.recipe) ?? 0) + 1);
  const [gapKey, gapCount] = [...gaps.entries()].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
  const gapRecipe = training.recipes.find((r) => r.key === gapKey);

  const hours = Array.from({ length: 12 }, (_, i) => i + 12);
  const maxHour = Math.max(0.0001, ...hours.map((h) => stats.byHour[h] ?? 0));
  const fmtHour = (h: number) =>
    new Intl.DateTimeFormat(locale === "ar" ? "ar-JO-u-nu-arab" : "en-JO", { hour: "numeric" }).format(new Date(2026, 0, 1, h % 24));

  const recipeCols = training.recipes.filter((r) => staff.some((s) => s.assigned.includes(r.key)));
  const ago = (at: number | null) => {
    if (!at) return t("admin.never");
    const m = Math.max(1, Math.round((now - at) / 60_000));
    if (m < 60) return t("admin.agoMin", { n: m });
    if (m < 60 * 24) return t("admin.agoHour", { n: Math.round(m / 60) });
    return t("admin.agoDay", { n: Math.round(m / 1440) });
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="text-[13px] text-muted">{t("admin.today", { day: dayName })}</div>
        <p className="mt-0.5 text-2xl font-bold leading-snug sm:text-[28px]">{headline}</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label={last ? (yesterday ? t("admin.ordersYesterday") : t("admin.ordersOn", { day: lastName })) : t("admin.ordersToday")}
          value={num(shown.orders)}
          note={weekAgoOrders ? t("admin.vsLastWeek", { p: pctText(ordersDelta) }) : money(shown.revenue)}
          up={ordersDelta >= 0}
        />
        <Kpi
          label={t("admin.avgTicket")}
          value={money(shown.avgTicket, { symbol: false })}
          note={t("admin.vsAvg", { p: money(ticketDelta, { sign: true }) })}
          up={ticketDelta >= 0}
        />
        <Kpi
          label={t("admin.upsellAccept")}
          value={percent(stats.upsell.double)}
          note={t("admin.topUpsell", { name: stats.upsell.double >= stats.upsell.meal ? t("admin.double") : t("admin.meal") })}
        />
        <Kpi
          label={t("admin.staffReady")}
          value={`${num(staffPct)}${locale === "ar" ? "٪" : "%"}`}
          note={gapRecipe && gapCount ? t("admin.notMastered", { n: gapCount, recipe: pick(gapRecipe.name) }) : t("admin.allMastered")}
          warn={Boolean(gapCount)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* Orders by hour */}
        <Panel title={t("admin.byHour")} hint={t("admin.byHourHint")}>
          <div className="flex h-44 items-end gap-1.5" dir="ltr" role="img" aria-label={t("admin.byHour")}>
            {hours.map((h, i) => {
              const v = stats.byHour[h] ?? 0;
              const peak = stats.peak && h >= stats.peak.from && h < stats.peak.to;
              return (
                <div key={h} className="flex h-full flex-1 flex-col justify-end" title={`${fmtHour(h)} · ${t("admin.units", { n: Math.round(v) })}`}>
                  <div
                    className={`byo-grow-up w-full origin-bottom rounded-t-md ${peak ? "bg-brand" : "bg-brand-tint"}`}
                    style={{ height: `${Math.max(3, (v / maxHour) * 100)}%`, animationDelay: `${i * 30}ms` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-muted" dir="ltr">
            {hours.filter((h) => h % 2 === 0).map((h) => (
              <span key={h}>{fmtHour(h)}</span>
            ))}
          </div>
          {stats.peak && (
            <p className="mt-2 text-[13px] text-muted">
              {t("admin.peakNote", { a: fmtHour(stats.peak.from), b: fmtHour(stats.peak.to) })}
            </p>
          )}
        </Panel>

        {/* Top add-ons */}
        <Panel title={t("admin.topAddons")} hint={t("admin.topAddonsHint")}>
          <ul className="flex flex-col gap-3 text-sm">
            {stats.addons.map((a) => (
              <li key={a.key}>
                <div className="flex justify-between">
                  <span>{a.kind === "double" ? t("admin.double") : a.kind === "meal" ? t("admin.meal") : pick(a.name)}</span>
                  <b>{percent(a.share)}</b>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-ink/6">
                  <div
                    className="byo-fill h-full rounded-full bg-brand"
                    style={{ width: "100%", ["--p" as string]: String(Math.min(1, a.share)) }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {/* Staff training */}
      <Panel
        title={t("admin.staffTraining")}
        actions={
          <a href="#staff" className="text-sm font-bold text-brand-text">
            {t("admin.assign")}
          </a>
        }
      >
        <div className="-mx-1 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead>
              <tr className="text-muted">
                <th className="px-1.5 py-2 text-start font-medium">{t("admin.staffCol")}</th>
                <th className="px-1.5 py-2 text-start font-medium">{t("admin.readinessCol")}</th>
                {recipeCols.map((r) => (
                  <th key={r.key} className="px-1.5 py-2 text-start font-medium">
                    {pick(r.name)}
                  </th>
                ))}
                <th className="px-1.5 py-2 text-start font-medium">{t("admin.lastPractice")}</th>
              </tr>
            </thead>
            <tbody>
              {ready.map(({ s, r }) => {
                const last = attempts.filter((a) => a.staff === s.key).reduce((m, a) => Math.max(m, a.at), 0);
                return (
                  <tr key={s.key} className="border-t border-line">
                    <td className="px-1.5 py-2.5">
                      <span className="flex items-center gap-2">
                        <span className="grid size-8 place-items-center rounded-full bg-gold font-bold">{pick(s.name).slice(0, 1)}</span>
                        <b>{pick(s.name)}</b>
                      </span>
                    </td>
                    <td className="px-1.5 py-2.5 font-bold tabular-nums">{percent(r.percent / 100)}</td>
                    {recipeCols.map((rec) => {
                      if (!s.assigned.includes(rec.key)) return <td key={rec.key} className="px-1.5 py-2.5 text-muted">—</td>;
                      const p = recipeProgress(training, attempts, s.key, rec.key);
                      const [label, cls] = p.mastered
                        ? [t("admin.mastered"), "bg-ok/15 text-ok"]
                        : p.practice
                          ? [t("admin.practiced"), "bg-gold/25 text-[#92400E]"]
                          : p.learn
                            ? [t("admin.learned"), "bg-brand-tint text-brand-strong"]
                            : [t("admin.notStarted"), "bg-ink/6 text-muted"];
                      return (
                        <td key={rec.key} className="px-1.5 py-2.5">
                          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${cls}`}>
                            {label}
                            {p.best !== null && p.mastered ? ` · ${percent(p.best / 100)}` : ""}
                          </span>
                        </td>
                      );
                    })}
                    <td className="px-1.5 py-2.5 text-muted">{ago(last || null)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Recent orders + best sellers */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title={t("admin.recentOrders")}>
          {stats.recent.length === 0 ? (
            <p className="text-muted">{t("admin.noOrders")}</p>
          ) : (
            <ul className="divide-y divide-line">
              {stats.recent.map((o) => {
                const lines = kitchenTicket(cat, o);
                const summary = lines
                  .map((l) => `${l.customName ? `«${l.customName}»` : l.custom ? t("kitchen.custom") : pick(l.title)}${l.qty > 1 ? ` ×${num(l.qty)}` : ""}`)
                  .join(" · ");
                return (
                  <li key={o.id} className="flex items-center gap-3 py-2.5">
                    <b className="w-14 shrink-0 tabular-nums" dir="ltr">
                      #{num(o.number)}
                    </b>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold">{summary}</div>
                      <div className="text-xs text-muted">
                        {o.customer || "—"} · {ago(o.created_at)}
                        {o.source === "demo" && <span className="ms-1.5 rounded bg-brand px-1.5 text-[10px] font-bold text-brand-ink">{t("admin.live")}</span>}
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${STATUS_STYLE[o.status]}`}>{t(`order.status_${o.status}`)}</span>
                    <b className="w-20 shrink-0 text-end text-sm tabular-nums">{money(o.total, { symbol: false })}</b>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        <Panel title={t("admin.bestSellers")}>
          <ul className="flex flex-col gap-2.5 text-sm">
            {stats.bestSellers.map((b, i) => (
              <li key={b.key} className="flex items-center gap-2.5">
                <span className="grid size-7 place-items-center rounded-full bg-ink text-xs font-bold text-paper">{num(i + 1)}</span>
                <span className="flex-1 font-bold">{b.name ? pick(b.name) : t("kitchen.custom")}</span>
                <span className="text-muted">{t("admin.units", { n: b.count })}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center gap-2 rounded-2xl bg-brand-soft p-3 text-sm">
            <ChefHat size={18} className="text-brand-text" aria-hidden="true" />
            <span>
              {last ? (yesterday ? t("admin.revenueYesterday") : t("admin.revenueOn", { day: lastName })) : t("admin.revenue")}:{" "}
              <b>{money(shown.revenue)}</b>
            </span>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function Kpi({ label, value, note, up, warn }: { label: string; value: string; note: string; up?: boolean; warn?: boolean }) {
  const Icon = up === undefined ? null : up ? TrendingUp : TrendingDown;
  return (
    <div className="rounded-[20px] bg-white p-4 shadow-[0_4px_14px_rgb(42_26_18/0.05)]">
      <div className="text-[13px] text-muted">{label}</div>
      <b className="block text-[28px] leading-tight tabular-nums">{value}</b>
      <div className={`mt-0.5 flex items-center gap-1 text-[13px] font-bold ${warn ? "text-[#B45309]" : up === false ? "text-bad" : up ? "text-ok" : "text-muted"}`}>
        {Icon && <Icon size={14} aria-hidden="true" />}
        <span className="line-clamp-2">{note}</span>
      </div>
    </div>
  );
}
