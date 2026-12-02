/**
 * Static first frames for the customer screens, rendered into the HTML at
 * build time (seed menu + bundled pack), so the burger shows before any
 * JavaScript runs. The live screen replaces it in place once data loads.
 * No text: the visitor's language isn't known until the store loads.
 */
import seedJson from "../../../data/seed/demo-restaurant.json";
import { RestaurantData } from "@/engine/types";
import { buildCatalog, stackBuilder } from "@/engine/catalog";
import { defaultBurger, stackGeometry } from "@/engine/stack";
import { resolveBurgerAsset, type ResolvedLayer } from "@/engine/pack";
import { DEFAULT_PACK } from "@/lib/packs";

function shellLayers(): { layers: ResolvedLayer[]; canvas: number } | null {
  const seed = RestaurantData.safeParse(seedJson);
  if (!seed.success || !DEFAULT_PACK) return null;
  const cat = buildCatalog(seed.data, DEFAULT_PACK);
  const builder = stackBuilder(seed.data);
  if (!builder) return null;
  const keys = [...(builder.stage_asset ? [builder.stage_asset] : []), ...defaultBurger(cat, builder).layers.map((l) => l.asset)];
  const layers = keys.map((k) => resolveBurgerAsset(DEFAULT_PACK!, k)).filter((l): l is ResolvedLayer => !!l);
  return { layers, canvas: DEFAULT_PACK.canvas_width };
}

const SHELL = shellLayers();

export function StaticStack({ width }: { width: number }) {
  if (!SHELL) return null;
  const geo = stackGeometry(SHELL.layers);
  const s = width / SHELL.canvas;
  return (
    <div className="relative" style={{ width, height: (geo.maxTop - geo.minBottom) * s }} aria-hidden="true">
      {SHELL.layers.map((l, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- pack art
        <img
          key={`${l.key}-${i}`}
          src={l.url}
          alt=""
          fetchPriority={i === SHELL.layers.length - 1 ? "high" : undefined}
          className="absolute start-0"
          style={{ width, height: l.height * s, bottom: (geo.placements[i]!.bottom - geo.minBottom) * s, zIndex: i + 1 }}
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
      <section
        className="relative mx-4 shrink-0 overflow-hidden rounded-[28px] bg-[radial-gradient(circle_at_50%_40%,#fff,color-mix(in_oklab,var(--brand)_14%,var(--paper)))]"
        style={{ height: "clamp(210px, 34dvh, 310px)" }}
      >
        <div className="absolute inset-x-0 bottom-6 flex justify-center">
          <StaticStack width={220} />
        </div>
      </section>
      <div className="flex gap-1.5 px-4 pt-3">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`h-9 w-24 shrink-0 ${bar}`} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2.5 px-4 pt-[74px]">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-[104px] rounded-[20px] bg-white shadow-[0_3px_10px_rgb(42_26_18/0.06)]" />
        ))}
      </div>
    </div>
  );
}
