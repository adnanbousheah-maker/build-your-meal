"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import {
  BarChart3,
  ChefHat,
  ChevronRight,
  Copy,
  GraduationCap,
  Play,
  Settings,
  Share2,
  Smartphone,
} from "lucide-react";
import { useT, type MessageKey } from "@/i18n";
import { useDemo } from "@/store/demo";
import { MODE_ROUTES, useUi, type SoonKey } from "@/lib/ui";
import { TOUR_STEPS, useTour } from "@/lib/tour";
import { useMedia } from "@/lib/hooks";
import { BrandMark } from "@/components/ui/BrandMark";
import { LangToggle } from "@/components/ui/LangToggle";
import { BurgerStack } from "@/components/pack/BurgerStack";
import { DashboardVisual, OrderingVisual, TrainingVisual } from "./IdeaVisuals";
import { QrCode } from "./QrCode";

/** Pitch landing for the restaurant owner. */
export function Landing() {
  const { t, pick } = useT();
  const r = useDemo((s) => s.data.restaurant);
  const openSettings = useUi((s) => s.setSettingsOpen);
  const openSoonSheet = useUi((s) => s.openSoon);
  const router = useRouter();
  const startTour = useTour((s) => s.start);
  /** Built modes navigate; the rest show the tasteful "coming soon" sheet. */
  const openSoon = (k: SoonKey) => {
    const route = MODE_ROUTES[k];
    if (route) router.push(route);
    else openSoonSheet(k);
  };

  return (
    <div className="min-h-dvh bg-paper pb-safe">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 pt-[calc(var(--safe-top)+14px)] sm:px-6 lg:gap-6">
        {/* Top bar */}
        <header className="flex items-center gap-3">
          <BrandMark size={44} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-lg font-bold leading-tight">{pick(r.name)}</div>
            <div className="truncate text-xs text-muted">{pick(r.tagline)}</div>
          </div>
          <LangToggle />
          <button
            type="button"
            onClick={() => openSettings(true)}
            aria-label={t("common.settings")}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-paper active:scale-95"
          >
            <Settings size={20} aria-hidden="true" />
          </button>
        </header>

        <Hero
          onTour={() => {
            startTour();
            router.push(TOUR_STEPS[0].route);
          }}
          onCustomer={() => openSoon("customer")}
        />

        <p className="text-center text-sm font-medium text-muted">{t("landing.chips")}</p>

        <ModeGrid onOpen={openSoon} />

        <section aria-labelledby="ideas" className="mt-2">
          <h2 id="ideas" className="mb-3 px-1 text-xl font-bold lg:text-2xl">
            {t("landing.ideasTitle")}
          </h2>
          <div className="grid gap-3 md:grid-cols-3">
            <IdeaCard
              n={1}
              prefix="landing.idea1"
              visual={<OrderingVisual />}
              action={
                <div className="flex gap-2">
                  <button type="button" className="btn-primary h-12 flex-1 px-4 text-sm" onClick={() => openSoon("customer")}>
                    {t("landing.openCustomer")}
                  </button>
                  <button type="button" className="btn-ghost px-4" onClick={() => openSoon("kitchen")}>
                    {t("landing.openKitchen")}
                  </button>
                </div>
              }
            />
            <IdeaCard
              n={2}
              prefix="landing.idea2"
              visual={<TrainingVisual />}
              action={
                <button type="button" className="btn-dark h-12 w-full text-sm" onClick={() => openSoon("training")}>
                  {t("landing.openTraining")}
                </button>
              }
            />
            <IdeaCard
              n={3}
              prefix="landing.idea3"
              visual={<DashboardVisual />}
              action={
                <button type="button" className="btn-ghost w-full" onClick={() => openSoon("dashboard")}>
                  {t("landing.openDashboard")}
                </button>
              }
            />
          </div>
        </section>

        <QrCard />

        <footer className="flex flex-col items-center gap-3 py-6 text-center">
          <button type="button" className="btn-ghost" onClick={() => openSettings(true)}>
            <Settings size={18} aria-hidden="true" />
            {t("landing.editBrand")}
          </button>
          <p className="max-w-sm text-xs text-muted">{t("landing.footer")}</p>
          <p className="text-xs font-bold text-muted">
            {t("app.product")} · {t("app.demoBadge")}
          </p>
        </footer>
      </div>
    </div>
  );
}

function Hero({ onTour, onCustomer }: { onTour: () => void; onCustomer: () => void }) {
  const { t, pick } = useT();
  const name = useDemo((s) => s.data.restaurant.name);
  const presets = useDemo((s) => s.data.presets);
  const builder = useDemo((s) => s.data.builders.find((b) => b.kind === "stack"));
  const wide = useMedia("(min-width: 768px)");
  const burgers = presets.filter((p) => p.builder === (builder?.key ?? "burger"));
  const hero = burgers.find((p) => p.badge) ?? burgers[0];

  const burger =
    hero && builder ? (
      <BurgerStack layers={hero.layers} stage={builder.stage_asset} width={wide ? 340 : 158} build breathe gapMs={260} />
    ) : null;

  return (
    <section className="relative overflow-hidden rounded-[28px] bg-ink text-paper">
      {/* warm glow behind the burger */}
      <div
        className="pointer-events-none absolute -bottom-28 end-[-80px] size-80 rounded-full opacity-40 blur-3xl md:end-10 md:size-[26rem]"
        style={{ background: "var(--brand)" }}
        aria-hidden="true"
      />
      <div className="relative flex flex-col p-5 md:min-h-[440px] md:p-10">
        <div className="text-[13px] font-bold text-gold">{t("landing.eyebrow", { name: pick(name) })}</div>
        <h1 className="mt-2 text-[34px] font-bold leading-[1.12] md:max-w-[13ch] md:text-6xl">
          {t("landing.headline")
            .split("\n")
            .map((line, i) => (
              <span key={i} className="block">
                {line}
              </span>
            ))}
        </h1>

        <div className="mt-3 flex items-end gap-2">
          <p className="flex-1 text-[15px] leading-relaxed text-paper/75 md:max-w-md md:flex-none md:text-lg">
            {t("landing.sub")}
          </p>
          {!wide && <div className="pointer-events-none -me-2 -mb-1 shrink-0">{burger}</div>}
        </div>

        <div className="relative z-10 mt-5 flex gap-2 md:mt-auto md:pt-8">
          <button type="button" onClick={onCustomer} className="btn-primary h-13 flex-1 whitespace-nowrap px-4 md:h-14 md:flex-none md:px-7">
            {t("landing.ctaCustomer")}
            <ChevronRight size={18} className="flip-rtl" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onTour}
            className="inline-flex h-13 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-white/12 px-4 text-sm font-bold text-paper active:scale-[.97] md:h-14 md:px-7 md:text-base"
          >
            <Play size={16} fill="currentColor" aria-hidden="true" />
            {t("landing.ctaTour")}
          </button>
        </div>

        {wide && <div className="pointer-events-none absolute bottom-8 end-12">{burger}</div>}
      </div>
    </section>
  );
}

const MODES: { key: SoonKey; icon: typeof Smartphone; title: MessageKey; hint: MessageKey; tone: string }[] = [
  { key: "customer", icon: Smartphone, title: "modes.customer", hint: "landing.modeCustomerHint", tone: "bg-brand text-brand-ink" },
  { key: "kitchen", icon: ChefHat, title: "modes.kitchen", hint: "landing.modeKitchenHint", tone: "bg-[#0F0D0C] text-night-text" },
  {
    key: "training",
    icon: GraduationCap,
    title: "modes.training",
    hint: "landing.modeTrainingHint",
    tone: "bg-[linear-gradient(135deg,#F5B301,var(--brand))] text-night",
  },
  { key: "dashboard", icon: BarChart3, title: "modes.dashboard", hint: "landing.modeDashboardHint", tone: "bg-white text-ink ring-1 ring-line" },
];

function ModeGrid({ onOpen }: { onOpen: (k: SoonKey) => void }) {
  const { t } = useT();
  return (
    <section aria-label={t("landing.modesTitle")}>
      <h2 className="sr-only">{t("landing.modesTitle")}</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {MODES.map(({ key, icon: Icon, title, hint, tone }) => (
          <button
            key={key}
            type="button"
            onClick={() => onOpen(key)}
            className={`flex min-h-[124px] flex-col items-start justify-between rounded-[24px] p-4 text-start shadow-[0_6px_18px_rgb(0_0_0/0.06)] transition-transform active:scale-[.97] ${tone}`}
          >
            <span className="flex w-full items-center justify-between">
              <span className="grid size-11 place-items-center rounded-2xl bg-current/10">
                <Icon size={24} aria-hidden="true" />
              </span>
              <ChevronRight size={20} className="flip-rtl opacity-70" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-[17px] font-bold leading-tight">{t(title)}</span>
              <span className="block text-xs opacity-75">{t(hint)}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

function IdeaCard({
  n,
  prefix,
  visual,
  action,
}: {
  n: number;
  prefix: "landing.idea1" | "landing.idea2" | "landing.idea3";
  visual: ReactNode;
  action: ReactNode;
}) {
  const { t, num } = useT();
  return (
    <article className="card flex flex-col gap-3 p-4">
      {visual}
      <div className="flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-full bg-ink text-xs font-bold text-paper">{num(n)}</span>
        <span className="text-xs font-bold uppercase tracking-wide text-brand-text">{t(`${prefix}Tag`)}</span>
      </div>
      <h3 className="text-lg font-bold leading-snug">{t(`${prefix}Title`)}</h3>
      <p className="text-sm leading-relaxed text-muted">{t(`${prefix}Body`)}</p>
      <p className="text-xs font-bold text-ink/70">{t(`${prefix}Points`)}</p>
      <div className="mt-auto pt-1">{action}</div>
    </article>
  );
}

function QrCard() {
  const { t, pick } = useT();
  const toast = useUi((s) => s.toast);
  const name = useDemo((s) => s.data.restaurant.name);
  const url = `${window.location.origin}/order/`;
  const canShare = typeof navigator.share === "function";

  return (
    <section className="card flex flex-col items-center gap-5 p-5 sm:flex-row sm:items-center sm:p-6" aria-labelledby="qr-title">
      <div className="relative shrink-0 rounded-[22px] bg-white p-3 ring-2 ring-dashed ring-brand/40">
        <QrCode value={url} size={168} />
        <div className="absolute inset-0 grid place-items-center">
          <div className="rounded-[14px] bg-white p-1">
            <BrandMark size={38} />
          </div>
        </div>
      </div>
      <div className="flex flex-1 flex-col items-center gap-2 text-center sm:items-start sm:text-start">
        <h2 id="qr-title" className="text-xl font-bold">
          {t("landing.qrTitle")}
        </h2>
        <p className="text-sm text-muted">{t("landing.qrBody")}</p>
        <p className="text-xs font-bold text-brand-text">{t("landing.qrHint")}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            className="btn-ghost"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                toast(t("common.copied"));
              } catch {
                toast(url, "info");
              }
            }}
          >
            <Copy size={18} aria-hidden="true" />
            {t("common.copy")}
          </button>
          {canShare && (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => navigator.share({ title: pick(name), url }).catch(() => undefined)}
            >
              <Share2 size={18} aria-hidden="true" />
              {t("common.share")}
            </button>
          )}
          <Link href="/order/" className="btn-ghost">
            {t("modes.customer")}
            <ChevronRight size={18} className="flip-rtl" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
