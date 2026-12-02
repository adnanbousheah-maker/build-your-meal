"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, Dices, Eraser, Star } from "lucide-react";
import { useT } from "@/i18n";
import { useCatalog } from "@/lib/catalog";
import type { Catalog } from "@/engine/catalog";
import { stackBuilder } from "@/engine/catalog";
import {
  assetsOf,
  burgerHeight,
  fromLayers,
  proteinCount,
  isSelected,
  removeLayer,
  selectIngredient,
  setProteinCount,
  validateBurger,
  type BurgerState,
} from "@/engine/stack";
import { priceBurger } from "@/engine/pricing";
import { funTitle } from "@/engine/titles";
import { evaluateUpsells, fillMessage } from "@/engine/upsell";
import { surpriseBurger } from "@/engine/surprise";
import { scoreBurger } from "@/engine/training/score";
import { generateRush } from "@/engine/training/rush";
import { BurgerStack } from "@/components/pack/BurgerStack";

/** Phase-2 test page: every number comes from src/engine. */
export function Lab() {
  const { t } = useT();
  const cat = useCatalog();
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-4 px-4 pb-[calc(var(--safe-bottom)+24px)] pt-[calc(var(--safe-top)+14px)]">
      <header className="flex items-center gap-3">
        <Link href="/" aria-label={t("common.back")} className="grid size-11 place-items-center rounded-full bg-white shadow-sm active:scale-95">
          <ChevronLeft size={20} className="flip-rtl" aria-hidden="true" />
        </Link>
        <h1 className="text-xl font-bold">🧪 {t("lab.title")}</h1>
      </header>
      <p className="rounded-2xl bg-brand-soft p-3 text-sm text-ink/80">{t("lab.note")}</p>
      {cat ? (
        <>
          <BurgerLab cat={cat} />
          <RushLab cat={cat} />
        </>
      ) : (
        <p className="py-10 text-center text-muted">{t("lab.loading")}</p>
      )}
    </main>
  );
}

function Card({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="card flex flex-col gap-3 p-4">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Stat({ label, value, accent }: { label: string; value: ReactNode; accent?: boolean }) {
  return (
    <div className={`rounded-2xl px-3 py-2 ${accent ? "bg-ink text-paper" : "bg-ink/5"}`}>
      <div className="text-xs opacity-70">{label}</div>
      <div className="text-base font-bold">{value}</div>
    </div>
  );
}

function BurgerLab({ cat }: { cat: Catalog }) {
  const { t, pick, money, num } = useT();
  const builder = stackBuilder(cat.data)!;
  const classic = cat.data.presets.find((p) => p.builder === builder.key);
  const [s, setS] = useState<BurgerState>(() => fromLayers(classic?.layers ?? [], builder.key));
  const [notice, setNotice] = useState<string | null>(null);
  const recipes = cat.data.training.recipes.filter((r) => r.builder === builder.key);
  const [recipeKey, setRecipeKey] = useState(recipes[0]?.key ?? "");
  const recipe = recipes.find((r) => r.key === recipeKey);

  const price = priceBurger(cat, s);
  const height = burgerHeight(cat, s);
  const title = funTitle(cat, s);
  const issues = validateBurger(cat, builder, s);
  const proteins = proteinCount(cat, s);
  const proteinStep = builder.steps.find((st) => st.count);
  const mainProtein = s.layers.map((l) => cat.byAsset.get(l.asset)?.ingredient).find((i) => i?.category === "protein");
  const offer = evaluateUpsells(cat, { type: "step_completed", step: proteinStep?.key ?? "protein" }, {
    vars: { count: proteins, protein_key: mainProtein?.key ?? "" },
  })[0];
  const score = recipe ? scoreBurger(recipe, assetsOf(s), cat.data.training.scoring) : null;
  const stepName = (key: string) => pick(builder.steps.find((st) => st.key === key)?.title);
  const assetName = (a: string) => pick(cat.manifest.burger[a]?.name) || a;

  return (
    <Card title={t("lab.burger")}>
      <p className="text-sm text-muted">{t("lab.tapToAdd")}</p>
      <div className="flex flex-wrap gap-2">
        {classic && (
          <button type="button" className="btn-ghost h-11" onClick={() => setS(fromLayers(classic.layers, builder.key))}>
            {pick(classic.name)}
          </button>
        )}
        <button type="button" className="btn-ghost h-11" onClick={() => setS(surpriseBurger(cat, Math.floor(Math.random() * 1e9)))}>
          <Dices size={18} aria-hidden="true" /> {t("lab.surprise")}
        </button>
        <button type="button" className="btn-ghost h-11" onClick={() => setS(fromLayers([], builder.key))}>
          <Eraser size={18} aria-hidden="true" /> {t("lab.clear")}
        </button>
      </div>

      <div className="flex flex-col gap-3">
        {builder.steps
          .filter((st) => st.categories)
          .map((st) => (
            <div key={st.key}>
              <div className="mb-1.5 text-xs font-bold text-muted">{pick(st.title)}</div>
              <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
                {cat.data.ingredients
                  .filter((i) => !i.hidden && st.categories!.includes(i.category))
                  .map((i) => (
                    <button
                      key={i.key}
                      type="button"
                      aria-pressed={isSelected(cat, s, i)}
                      onClick={() => {
                        const r = selectIngredient(cat, builder, s, i);
                        setS(r.state);
                        setNotice(r.ok ? null : t("lab.limit", { max: r.max, step: stepName(r.step) }));
                      }}
                      className={`flex h-11 shrink-0 items-center gap-1 rounded-full px-3.5 text-sm font-bold active:scale-95 ${
                        isSelected(cat, s, i) ? "bg-ink text-paper" : "bg-white ring-1 ring-line"
                      }`}
                    >
                      {pick(i.name)}
                      {i.price > 0 && <span className="text-xs font-medium text-brand-text">{money(i.price, { sign: true, symbol: false })}</span>}
                    </button>
                  ))}
              </div>
              {st.count && (
                <div className="mt-1.5 flex gap-1.5">
                  {st.count.labels.ar.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setS((cur) => setProteinCount(cat, builder, cur, idx + 1))}
                      className={`h-10 rounded-full px-4 text-sm font-bold ${proteins === idx + 1 ? "bg-ink text-paper" : "bg-ink/5"}`}
                    >
                      {pick({ ar: st.count!.labels.ar[idx], en: st.count!.labels.en[idx] })}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
      </div>

      {notice && (
        <p role="status" className="byo-toast rounded-2xl bg-bad/10 px-3 py-2 text-sm font-bold text-bad">
          {notice}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
        <div className="grid min-h-48 place-items-center rounded-2xl bg-[radial-gradient(circle_at_50%_40%,#fff,color-mix(in_oklab,var(--brand)_12%,var(--paper)))] p-3">
          <BurgerStack layers={assetsOf(s)} stage={builder.stage_asset} width={170} />
        </div>
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-3 gap-2">
            <Stat label={t("lab.price")} value={money(price.subtotal)} accent />
            <Stat label={t("lab.height")} value={t("lab.cm", { n: height.cm })} />
            <Stat label={t("lab.title_")} value={title ? pick(title.title) : <span className="text-xs font-medium opacity-60">{t("lab.noTitle")}</span>} />
          </div>
          <ul className="rounded-2xl bg-ink/5 px-3 py-2 text-sm">
            {price.lines.map((l) => (
              <li key={l.kind + l.key} className="flex justify-between gap-2 py-0.5">
                <span>
                  {pick(l.name)} {l.qty > 1 && <span className="text-muted">×{num(l.qty)}</span>}
                </span>
                <b>{money(l.total)}</b>
              </li>
            ))}
          </ul>
          <p className={`text-sm font-bold ${issues.length ? "text-bad" : "text-ok"}`}>
            {issues.length
              ? issues
                  .map((i) =>
                    i.kind === "missing" ? t("lab.issue_missing", { step: stepName(i.step) }) : t("lab.issue_too_many", { step: stepName(i.step), max: i.max }),
                  )
                  .join(" · ")
              : t("lab.allGood")}
          </p>
          {offer && (
            <div className="byo-toast flex items-center gap-2 rounded-2xl bg-ink p-3 text-sm font-bold text-paper">
              <span className="flex-1">{fillMessage(pick(offer.rule.message), offer.values, (m) => money(m))}</span>
              <button type="button" className="h-9 rounded-full bg-brand px-4 text-brand-ink" onClick={() => setS((cur) => setProteinCount(cat, builder, cur, 2))}>
                {t("lab.upsellYes")}
              </button>
            </div>
          )}
        </div>
      </div>

      <div>
        <div className="mb-1.5 text-xs font-bold text-muted">{t("lab.layers")}</div>
        <div className="flex flex-wrap gap-1.5">
          {s.layers.map((l, i) => (
            <button key={l.id} type="button" onClick={() => setS((cur) => removeLayer(cur, l.id))} className="h-9 rounded-full bg-ink/5 px-3 text-xs font-bold active:bg-bad/15">
              {num(i + 1)}. {assetName(l.asset)} ✕
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border-[1.5px] border-dashed border-ink/15 p-3">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h3 className="font-bold">{t("lab.training")}</h3>
          <select className="field h-11 w-auto flex-1" value={recipeKey} onChange={(e) => setRecipeKey(e.target.value)}>
            {recipes.map((r) => (
              <option key={r.key} value={r.key}>
                {pick(r.name)}
              </option>
            ))}
          </select>
        </div>
        <p className="mb-2 text-xs text-muted">{t("lab.trainingHint")}</p>
        {score && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <b className="text-3xl">{num(score.score / 100, { style: "percent" })}</b>
              <span className="flex gap-0.5 text-gold">
                {[0, 1, 2].map((i) => (
                  <Star key={i} size={22} fill={i < score.stars ? "currentColor" : "none"} className={i < score.stars ? "" : "opacity-30"} aria-hidden="true" />
                ))}
              </span>
            </div>
            {score.mistakes.length === 0 ? (
              <p className="text-sm font-bold text-ok">{t("lab.noMistakes")}</p>
            ) : (
              <ul className="flex flex-col gap-1.5 text-sm">
                {score.mistakes.map((m, i) => (
                  <li key={i} className="rounded-xl bg-bad/5 px-3 py-2">
                    <div className="flex justify-between gap-2 font-bold">
                      <span>
                        {t(`lab.m_${m.kind}`, {
                          item: assetName(m.item),
                          expected: String(m.expected ?? ""),
                          actual: String(m.actual ?? ""),
                        })}
                      </span>
                      <span className="text-bad">{num(m.points)}</span>
                    </div>
                    {m.tip && <div className="text-xs text-muted">💡 {pick(m.tip)}</div>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

function RushLab({ cat }: { cat: Catalog }) {
  const { t, pick, num } = useT();
  const [seed, setSeed] = useState(27);
  const orders = useMemo(
    () => generateRush(cat.data.training, cat.data.training.recipes.map((r) => r.key), seed, { startNumber: 27 }),
    [cat, seed],
  );
  return (
    <Card title={t("lab.rush")}>
      <p className="text-sm text-muted">{t("lab.rushHint")}</p>
      <ul className="flex flex-col gap-2">
        {orders.map((o) => (
          <li key={o.n} className="byo-toast flex items-center gap-3 rounded-2xl bg-night p-3 text-night-text">
            <b className="text-xl">#{num(o.n)}</b>
            <div className="flex-1">
              <div className="font-bold">{pick(o.recipe.name)}</div>
              {o.modifiers.length > 0 && <div className="text-sm text-bad-soft">{o.modifiers.map((m) => pick(m.label)).join(" · ")}</div>}
            </div>
            <span className="text-sm text-night-muted">{t("lab.seconds", { n: o.seconds })}</span>
          </li>
        ))}
      </ul>
      <button type="button" className="btn-dark h-12" onClick={() => setSeed((x) => x + 1)}>
        <Dices size={18} aria-hidden="true" /> {t("lab.reshuffle")}
      </button>
    </Card>
  );
}
