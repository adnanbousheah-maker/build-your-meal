"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Presentation, X } from "lucide-react";
import { useT } from "@/i18n";
import { TOUR_STEPS, useTour } from "@/lib/tour";

/**
 * The presenter's guide, floating at the top of every screen during the
 * tour: what to show on this screen, and a button to the next one.
 */
export function TourBar() {
  const { t, num } = useT();
  const router = useRouter();
  const { active, step, collapsed, go, stop, setCollapsed } = useTour();
  if (!active) return null;
  const s = TOUR_STEPS[step]!;
  const isLast = step === TOUR_STEPS.length - 1;

  const move = (to: number) => {
    const next = TOUR_STEPS[to];
    if (!next) return;
    go(to);
    // Same page, other section (dashboard ↔ brand): the dashboard picks its
    // section from the hash and hears only `hashchange`, which a router push
    // never fires. pushState keeps the new entry known to the Next router, so
    // the browser's Back button still works; the event tells the dashboard.
    const [path, hash = ""] = next.route.split("#");
    const here = window.location.pathname.replace(/\/?$/, "/");
    if (here !== path) router.push(next.route);
    else if (window.location.hash.slice(1) !== hash) {
      window.history.pushState(null, "", next.route);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  };

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        className="byo-pop fixed end-3 top-[calc(var(--safe-top)+64px)] z-[80] flex h-11 items-center gap-1.5 rounded-full bg-gold px-3.5 text-sm font-bold text-night shadow-xl"
        aria-label={t("tour.open")}
      >
        <Presentation size={17} aria-hidden="true" />
        {num(step + 1)}/{num(TOUR_STEPS.length)}
      </button>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(var(--safe-top)+8px)] z-[80] flex justify-center px-3">
      <section
        className="byo-toast pointer-events-auto w-full max-w-md rounded-[20px] bg-night/95 px-3 py-2.5 text-night-text shadow-2xl ring-1 ring-white/10 backdrop-blur"
        aria-label={t("tour.title")}
        role="dialog"
      >
        <div className="flex items-center gap-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-gold text-xs font-bold text-night">{num(step + 1)}</span>
          <b className="min-w-0 flex-1 truncate text-sm">{t(`tour.${s.key}Title`)}</b>
          <div className="flex gap-1" aria-hidden="true">
            {TOUR_STEPS.map((x, i) => (
              <i key={x.key} className={`h-1.5 rounded-full ${i === step ? "w-4 bg-gold" : "w-1.5 bg-white/25"}`} />
            ))}
          </div>
          <button type="button" onClick={() => setCollapsed(true)} className="grid size-9 place-items-center rounded-full text-night-muted" aria-label={t("tour.minimize")}>
            <ChevronRight size={18} className="-rotate-90" aria-hidden="true" />
          </button>
          <button type="button" onClick={stop} className="grid size-9 place-items-center rounded-full text-night-muted" aria-label={t("tour.end")}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-night-text/85">{t(`tour.${s.key}Body`)}</p>
        <div className="mt-2 flex gap-2">
          {step > 0 && (
            <button type="button" onClick={() => move(step - 1)} className="flex h-9 items-center gap-1 rounded-full bg-white/10 px-3 text-[13px] font-bold">
              <ChevronLeft size={16} className="flip-rtl" aria-hidden="true" />
              {t("tour.prev")}
            </button>
          )}
          <button
            type="button"
            onClick={() => (isLast ? stop() : move(step + 1))}
            className="flex h-9 flex-1 items-center justify-center gap-1 rounded-full bg-gold text-[13px] font-bold text-night"
          >
            {isLast ? t("tour.finish") : t("tour.next", { step: t(`tour.${TOUR_STEPS[step + 1]!.key}Short`) })}
            {!isLast && <ChevronRight size={16} className="flip-rtl" aria-hidden="true" />}
          </button>
        </div>
      </section>
    </div>
  );
}
