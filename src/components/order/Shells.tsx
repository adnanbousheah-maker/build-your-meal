/**
 * Static first frames for the customer screens, rendered into the HTML at
 * build time (seed menu + bundled pack), so the burger shows before any
 * JavaScript runs. The live screen replaces it in place once data loads.
 * No text: the visitor's language isn't known until the store loads.
 */
import { freshSeed } from "@/store/seed";
import { buildCatalog, stackBuilder } from "@/engine/catalog";
import { defaultBurger, stackGeometry } from "@/engine/stack";
import { resolveBurgerAsset, type ResolvedLayer } from "@/engine/pack";
import { DEFAULT_PACK } from "@/lib/packs";
import { composedShot } from "@/lib/photoShots";

type Shell = { layers: ResolvedLayer[]; canvas: number };

function shellLayers(which: "default" | "hero"): Shell | null {
  if (!DEFAULT_PACK) return null;
  // Already validated once at load (store/seed); no second schema pass.
  const data = freshSeed();
  const cat = buildCatalog(data, DEFAULT_PACK);
  const builder = stackBuilder(data);
  if (!builder) return null;
  const presets = data.presets.filter((p) => p.builder === builder.key);
  const hero = presets.find((p) => p.badge) ?? presets[0];
  const burger = which === "hero" && hero ? hero.layers : defaultBurger(cat, builder).layers.map((l) => l.asset);
  const keys = [...(builder.stage_asset ? [builder.stage_asset] : []), ...burger];
  const layers = keys.map((k) => resolveBurgerAsset(DEFAULT_PACK!, k)).filter((l): l is ResolvedLayer => !!l);
  return { layers, canvas: DEFAULT_PACK.canvas_width };
}

const SHELLS = { default: shellLayers("default"), hero: shellLayers("hero") };

export function StaticStack({ width, which = "default", maxHeight }: { width: number; which?: "default" | "hero"; maxHeight?: number }) {
  const SHELL = SHELLS[which];
  if (!SHELL) return null;
  const geo = stackGeometry(SHELL.layers);
  const units = geo.maxTop - geo.minBottom;
  const w = maxHeight && units * (width / SHELL.canvas) > maxHeight ? (maxHeight / units) * SHELL.canvas : width;
  const s = w / SHELL.canvas;
  const composed = composedShot(DEFAULT_PACK, SHELL.layers.map((l) => l.key), {});
  if (composed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- pre-composed pack photo
      <img src={composed.src} srcSet={composed.srcSet} sizes={`${Math.round(w)}px`} alt="" fetchPriority="high" style={{ width: w, height: units * s }} aria-hidden="true" />
    );
  }
  return (
    <div className="relative" style={{ width: w, height: units * s }} aria-hidden="true">
      {SHELL.layers.map((l, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- pack art
        <img
          key={`${l.key}-${i}`}
          src={l.url}
          srcSet={l.srcSet}
          sizes={l.srcSet ? `${Math.round(w)}px` : undefined}
          alt=""
          fetchPriority={i === SHELL.layers.length - 1 ? "high" : undefined}
          className="absolute start-0"
          style={{ width: w, height: l.height * s, bottom: (geo.placements[i]!.bottom - geo.minBottom) * s, zIndex: i + 1 }}
        />
      ))}
    </div>
  );
}

const bar = "rounded-full bg-ink/6";

/** Same frame as the builder: header, stage with the default burger, tabs and option cards. */
export function BuilderShell() {
  return (
    <div className="mx-auto flex h-dvh w-full max-w-md flex-col bg-paper pt-[calc(var(--safe-top)+10px)]" aria-busy="true">
      <div className="flex items-center justify-between gap-2 px-4 pb-2">
        <span className="size-11 rounded-full bg-white shadow-[0_2px_8px_rgb(42_26_18/0.08)]" />
        <span className={`h-5 w-28 ${bar}`} />
        <span className={`h-11 w-24 ${bar}`} />
      </div>
      {/* Same box, colours and board position as the builder's stage (Builder.tsx). */}
      <section
        className="relative mx-3 shrink-0 overflow-hidden rounded-[32px] bg-[radial-gradient(120%_85%_at_50%_30%,#fffdf8_0%,color-mix(in_oklab,var(--brand)_10%,#fff6ea)_55%,color-mix(in_oklab,var(--brand)_22%,#f4e3cc)_100%)] shadow-[inset_0_-30px_60px_-30px_rgb(120_60_20/0.18)]"
        style={{ height: "clamp(260px, 44dvh, 420px)" }}
      >
        <div className="absolute inset-x-[-10%] bottom-[-38%] h-[62%] rounded-[50%] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--brand)_8%,#f7e7d1),transparent)]" />
        <div className="absolute inset-x-0 bottom-0 flex justify-center">
          <StaticStack width={210} />
        </div>
      </section>
      <div className="flex gap-1.5 overflow-hidden px-4 pt-3">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`h-9 w-24 shrink-0 ${bar}`} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2.5 px-4 pt-[66px]">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-[118px] rounded-[22px] bg-white shadow-[0_3px_10px_rgb(42_26_18/0.06)]" />
        ))}
      </div>
    </div>
  );
}

/** Same frame as the customer home: header, the dark hero with the hero burger, two cards. */
export function HomeShell() {
  return (
    <div className="min-h-dvh bg-paper" aria-busy="true">
      <div className="mx-auto flex w-full max-w-md flex-col pt-[calc(var(--safe-top)+12px)]">
        <div className="flex items-center gap-3 px-4 pb-2">
          <span className="size-[42px] rounded-[13px] bg-brand" />
          <span className="flex flex-1 flex-col gap-1.5">
            <span className={`h-4 w-28 ${bar}`} />
            <span className={`h-3 w-40 ${bar}`} />
          </span>
          <span className={`h-11 w-14 ${bar}`} />
          <span className="size-11 rounded-full bg-ink" />
        </div>
        <section className="relative mx-4 mt-1 flex min-h-[300px] flex-col overflow-hidden rounded-[28px] bg-ink px-5 pb-5 pt-5">
          <div className="pointer-events-none absolute -bottom-24 -end-20 size-72 rounded-full opacity-40 blur-3xl" style={{ background: "var(--brand)" }} />
          <div className="relative mt-auto flex items-end justify-between gap-2 pt-3">
            <span className="h-12 w-36 rounded-full bg-brand" />
            <div className="-mb-1 -me-1">
              <StaticStack width={150} which="hero" maxHeight={170} />
            </div>
          </div>
        </section>
        <div className="grid grid-cols-2 gap-3 px-4 pt-3.5">
          <span className="h-[150px] rounded-[22px] bg-white shadow-[0_6px_18px_rgb(42_26_18/0.07)]" />
          <span className="h-[150px] rounded-[22px] border-2 border-dashed border-brand bg-brand-soft" />
        </div>
      </div>
    </div>
  );
}
