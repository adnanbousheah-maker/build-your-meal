"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, CircleHelp, Hand, Sparkles, Zap } from "lucide-react";
import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useCart } from "@/store/cart";
import { useUi } from "@/lib/ui";
import { useCatalog } from "@/lib/catalog";
import { playCoin, playNope } from "@/lib/sound";
import { stackBuilder, type Catalog } from "@/engine/catalog";
import {
  burgerHeight,
  defaultBurger,
  isSelected,
  proteinCount,
  proteinLayers,
  removeIngredient,
  removeLayer,
  selectIngredient,
  setDoneness,
  setProteinCount,
  stepIngredientKeys,
  validateBurger,
  type BurgerState,
  type Layer,
} from "@/engine/stack";
import { priceBurger } from "@/engine/pricing";
import { evaluateUpsells, fillMessage, type UpsellOffer } from "@/engine/upsell";
import { funTitle } from "@/engine/titles";
import { cleanCustomerText } from "@/engine/text";
import type { Builder as BuilderT, BuilderStep, Ingredient } from "@/engine/types";
import { Stage } from "@/components/builder/Stage";
import { useBoot3D, useWant3D } from "@/components/burger3d/use3D";
import { BackButton, IngredientArt, useToastOffset } from "./parts";
import { useHeight } from "@/lib/hooks";
import { CoachIntro, CoachTip, useSeen } from "./Coach";

/** The burger builder: live stage on top, one step at a time below. */
export function Builder() {
  const cat = useCatalog();
  const data = useDemo((s) => s.data);
  const builder = stackBuilder(data);
  const draft = useCart((s) => s.draft);
  const startDraft = useCart((s) => s.startDraft);

  // Opened directly (e.g. a shared link): start a default burger.
  useEffect(() => {
    if (cat && builder && !draft) startDraft(defaultBurger(cat, builder), "direct");
  }, [cat, builder, draft, startDraft]);

  if (!cat || !builder || !draft) return <div className="min-h-dvh bg-paper" />;
  return <BuilderScreen key={draft.nonce} cat={cat} builder={builder} />;
}

function stepRule(step: BuilderStep): { kind: "one" | "upTo" | "none"; n: number; optional: boolean } {
  if (step.type === "combo" || !step.categories) return { kind: "none", n: 0, optional: true };
  const max = step.max ?? 1;
  return { kind: max <= 1 ? "one" : "upTo", n: max, optional: (step.min ?? 0) === 0 };
}

function BuilderScreen({ cat, builder }: { cat: Catalog; builder: BuilderT }) {
  const { t, pick, money, num } = useT();
  const router = useRouter();
  const draft = useCart((s) => s.draft)!;
  const setDraftState = useCart((s) => s.setDraftState);
  const commitDraft = useCart((s) => s.commitDraft);
  const fastMode = useDemo((s) => s.prefs.fastMode);
  const setPrefs = useDemo((s) => s.setPrefs);
  const sound = useDemo((s) => s.prefs.sound);
  const toast = useUi((s) => s.toast);
  useToastOffset(104);
  const [stageRef, stageH] = useHeight<HTMLElement>();

  const steps = builder.steps;
  const ready = draft.origin === "preset" || draft.origin === "surprise" || draft.origin === "edit";
  const [stepIdx, setStepIdx] = useState(0);
  const [visited, setVisited] = useState<Set<number>>(() => new Set(ready ? steps.map((_, i) => i) : [0]));
  const [offer, setOffer] = useState<UpsellOffer | null>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [shake, setShake] = useState<string | null>(null);
  const [chips, setChips] = useState<{ id: number; text: string }[]>([]);
  const chipId = useRef(0);

  const s = draft.state;
  const step = steps[stepIdx]!;
  const price = priceBurger(cat, s).subtotal;
  const comboPrice = draft.combo ? (cat.data.combos.find((c) => c.key === draft.combo)?.price ?? 0) : 0;
  const total = price + comboPrice;
  const height = burgerHeight(cat, s);
  const title = funTitle(cat, s);
  const issues = validateBurger(cat, builder, s);
  const isLast = stepIdx === steps.length - 1;

  const go = (i: number) => {
    setStepIdx(i);
    setVisited((v) => new Set(v).add(i));
  };

  const floatChip = (minor: number) => {
    if (minor <= 0) return;
    const id = ++chipId.current;
    setChips((c) => [...c.slice(-3), { id, text: money(minor, { sign: true }) }]);
    setTimeout(() => setChips((c) => c.filter((x) => x.id !== id)), 1100);
  };

  const update = (next: BurgerState) => {
    const before = price;
    setDraftState(next);
    floatChip(priceBurger(cat, next).subtotal - before);
  };

  const pickIngredient = (ing: Ingredient) => {
    const r = selectIngredient(cat, builder, s, ing);
    if (!r.ok) {
      setShake(ing.key);
      setTimeout(() => setShake(null), 450);
      if (sound) playNope();
      toast(t("order.limit", { max: r.max, step: pick(steps.find((st) => st.key === r.step)?.title) }), "bad");
      return;
    }
    update(r.state);
  };

  const onRemove = (layer: Layer) => {
    const ref = cat.byAsset.get(layer.asset);
    if (!ref) return;
    const next = ref.role === "single" ? removeLayer(s, layer.id) : removeIngredient(cat, s, ref.ingredient.key);
    setDraftState(next);
    toast(t("order.removed", { name: pick(ref.ingredient.name) }), "info");
  };

  const next = () => {
    // A required step (bun, protein) needs a pick before moving on.
    if (step.categories && (step.min ?? 0) > 0 && stepIngredientKeys(cat, s, step.categories).length < (step.min ?? 0)) {
      if (sound) playNope();
      toast(t("order.pickFirst", { step: pick(step.title).replace(/[؟?]$/, "") }), "bad");
      return;
    }
    // Upsell when leaving the protein step (e.g. "make it a double").
    if (step.count && !offer) {
      const main = proteinLayers(cat, s)[0];
      const [o] = evaluateUpsells(
        cat,
        { type: "step_completed", step: step.key },
        {
          vars: { count: proteinCount(cat, s), protein_key: main ? (cat.byAsset.get(main.asset)?.ingredient.key ?? "") : "" },
          dismissed,
        },
      );
      if (o) setOffer(o);
    } else if (offer) {
      setOffer(null);
      setDismissed((d) => new Set(d).add(offer.rule.key));
    }
    if (!isLast) {
      go(stepIdx + 1);
      return;
    }
    finish();
  };

  const finish = () => {
    const missing = issues.find((i) => i.kind === "missing");
    if (missing) {
      const i = steps.findIndex((st) => st.key === missing.step);
      toast(t("order.missing", { step: pick(steps[i]?.title) }), "bad");
      if (i >= 0) go(i);
      return;
    }
    commitDraft();
    if (sound) playCoin();
    toast(t("order.added"));
    router.push("/order/cart/");
  };

  const acceptOffer = () => {
    if (!offer) return;
    if (offer.rule.offer.action === "set_count") update(setProteinCount(cat, builder, s, Number(offer.rule.offer.value)));
    setDismissed((d) => new Set(d).add(offer.rule.key));
    setOffer(null);
  };

  /* ---- teaching: intro once, then one tip at a time ---- */
  const introSeen = useSeen("intro");
  const [helpOpen, setHelpOpen] = useState(false);
  // Let the stage and fonts paint first; the intro then slides in over a finished page.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    let off = false;
    const done = () => !off && setSettled(true);
    const fonts = typeof document !== "undefined" && document.fonts ? document.fonts.ready : Promise.resolve();
    const timer = setTimeout(() => void fonts.then(() => requestAnimationFrame(() => requestAnimationFrame(done))), 350);
    return () => {
      off = true;
      clearTimeout(timer);
    };
  }, []);
  const introOpen = helpOpen || (settled && introSeen === false && !fastMode && !ready);
  const spinSeen = useSeen("tipSpin");
  const holdSeen = useSeen("tipHold");
  const nextSeen = useSeen("tipNext");
  const stackCount = s.layers.length;
  // Only the 3D burger spins; the flat fallback must not teach a gesture it lacks.
  const want3D = useWant3D([builder.stage_asset, ...s.layers.map((l) => l.asset)]);
  const booted3D = useBoot3D(!!want3D);
  const spins = !!want3D && booted3D;
  // tipBun has no bubble: the empty-board hint already says it; the cards pulse.
  const tipId: string | null = introOpen || !settled
    ? null
    : stackCount === 0
      ? "tipBun"
      : stackCount >= 2 && spins && spinSeen === false
        ? "tipSpin"
        : stackCount >= 4 && holdSeen === false
          ? "tipHold"
          : stepIdx === 0 && stackCount >= 2 && nextSeen === false
            ? "tipNext"
            : null;
  const bubbleId = tipId === "tipBun" ? null : tipId;
  const tipText = bubbleId ? t(`coach.${bubbleId}` as "coach.tipSpin") : "";

  const tabsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = tabsRef.current?.querySelector<HTMLElement>('[aria-current="step"]');
    el?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [stepIdx]);

  const rule = stepRule(step);
  const options = useMemo(
    () => (step.categories ? cat.data.ingredients.filter((i) => !i.hidden && step.categories!.includes(i.category)) : []),
    [cat, step],
  );

  return (
    <div className="mx-auto flex h-dvh w-full max-w-md flex-col bg-paper pt-[calc(var(--safe-top)+10px)]">
      {/* Header */}
      <header className="flex items-center justify-between gap-2 px-4 pb-2">
        <BackButton href={draft.editingId ? "/order/cart/" : "/order/"} label={t("common.back")} />
        <h1 className="truncate text-[17px] font-bold">{pick(builder.name)}</h1>
        <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          aria-label={t("coach.help")}
          className="grid size-11 place-items-center rounded-full bg-ink/6 text-ink active:scale-95"
        >
          <CircleHelp size={19} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-pressed={fastMode}
          onClick={() => setPrefs({ fastMode: !fastMode })}
          className={`flex h-11 items-center gap-1 rounded-full px-3 text-[13px] font-medium active:scale-95 ${
            fastMode ? "bg-ink text-paper" : "bg-ink/6 text-ink"
          }`}
        >
          <Zap size={15} aria-hidden="true" />
          {t("order.fastMode")}
        </button>
        </div>
      </header>

      {/* Stage: a warm little photo studio for the burger */}
      <section
        ref={stageRef}
        className="relative mx-3 shrink-0 overflow-hidden rounded-[32px] bg-[radial-gradient(120%_85%_at_50%_30%,#fffdf8_0%,color-mix(in_oklab,var(--brand)_10%,#fff6ea)_55%,color-mix(in_oklab,var(--brand)_22%,#f4e3cc)_100%)] shadow-[inset_0_-30px_60px_-30px_rgb(120_60_20/0.18)]"
        style={{ height: "clamp(260px, 44dvh, 420px)" }}
        aria-label={t("order.holdToRemove")}
      >
        {/* the table the burger sits on */}
        <div className="pointer-events-none absolute inset-x-[-10%] bottom-[-38%] h-[62%] rounded-[50%] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--brand)_8%,#f7e7d1),transparent)]" />
        <div className={`absolute start-3.5 top-3.5 z-10 ${s.layers.length ? "" : "invisible"}`}>
          <span key={title?.key ?? "none"} className="byo-fade-in inline-flex rounded-2xl bg-ink/90 px-3 py-1.5 text-[13px] font-bold text-paper shadow-md">
            {title ? pick(title.title) : t("order.defaultTitle")}
          </span>
        </div>
        {/* Price chips */}
        <div className="pointer-events-none absolute inset-x-0 top-14 z-20 flex justify-center">
          {chips.map((c) => (
            <span key={c.id} className="byo-chip text-lg">
              {c.text}
            </span>
          ))}
        </div>
        <div className="absolute inset-x-0 bottom-0 top-10">
          <Stage
            layers={s.layers}
            stage={builder.stage_asset}
            width={210}
            maxHeight={Math.max(180, stageH - 40)}
            replayKey={draft.nonce}
            animateFirst={draft.origin !== "direct" && draft.origin !== "edit"}
            onRemove={onRemove}
          />
        </div>
        {tipId === "tipSpin" && (
          <Hand size={34} className="byo-hand-swipe pointer-events-none absolute start-1/2 top-[46%] -ms-4 text-ink/70 drop-shadow" aria-hidden="true" />
        )}
        {s.layers.length === 0 && (
          <p className="byo-pop absolute inset-x-8 top-[16%] text-center text-[15px] font-bold leading-relaxed text-brand-strong">{t("order.emptyHint")}</p>
        )}
        {s.layers.length > 0 && (
          <div className="pointer-events-none absolute bottom-3 start-3.5 z-10 rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-bold text-ink/70">
            {t("order.cmLayers", { cm: num(height.cm), n: num(s.layers.length) })}
          </div>
        )}
        {/* Tips sit across the top (over the title pill), never over the burger. */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-30">
          <CoachTip id={bubbleId} text={tipText} className="w-full justify-between" />
        </div>
      </section>
      {/* Teach dragging only where the burger can spin (3D wanted, even if not started yet). */}
      <CoachIntro open={introOpen} onClose={() => setHelpOpen(false)} spins={want3D !== false} />

      {/* Step tabs */}
      <nav ref={tabsRef} className="no-scrollbar flex shrink-0 snap-x gap-1.5 overflow-x-auto scroll-px-4 px-4 pt-3" aria-label={t("order.stepOf", { n: stepIdx + 1, total: steps.length })}>
        {steps.map((st, i) => {
          const done = i !== stepIdx && visited.has(i) && !issues.some((x) => x.step === st.key);
          return (
            <button
              key={st.key}
              type="button"
              onClick={() => go(i)}
              aria-current={i === stepIdx ? "step" : undefined}
              className={`flex h-9 shrink-0 snap-start items-center gap-1 whitespace-nowrap rounded-full px-3 text-[13px] font-bold transition-colors ${
                i === stepIdx ? "bg-ink text-paper" : done ? "bg-brand-tint text-brand-strong" : "bg-ink/5 font-medium text-ink"
              }`}
            >
              {done ? <Check size={14} aria-hidden="true" /> : <span className="opacity-70">{num(i + 1)}</span>}
              {pick(st.title).replace(/[؟?]$/, "")}
            </button>
          );
        })}
      </nav>

      {/* Step body (scrolls; the stage stays in view) */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-[150px] pt-3">
        <div className="px-1 pb-2.5">
          <div className="text-xs font-bold text-brand-text">{t("order.stepOf", { n: stepIdx + 1, total: steps.length })}</div>
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-xl font-bold">{pick(step.title)}</h2>
            {rule.kind !== "none" && (
              <span className="shrink-0 text-[13px] text-muted">
                {rule.kind === "one" ? t("order.pickOne") : t("order.upTo", { n: rule.n })}
                {rule.optional ? ` · ${t("order.optional")}` : ""}
              </span>
            )}
          </div>
        </div>

        {ready && stepIdx === 0 && (
          <div className="byo-toast mb-3 flex items-center gap-2 rounded-2xl bg-brand-soft px-3.5 py-2.5 text-sm font-bold text-brand-strong">
            <Sparkles size={18} aria-hidden="true" />
            <span className="flex-1">{t("order.readyBanner")}</span>
            <button type="button" onClick={() => go(steps.length - 1)} className="h-9 rounded-full bg-brand px-3.5 text-brand-ink">
              {t("order.addToCart")}
            </button>
          </div>
        )}

        {step.type === "combo" ? (
          <MealStep cat={cat} />
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2.5">
              {options.map((ing) => {
                const on = isSelected(cat, s, ing);
                return (
                  <button
                    key={ing.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => pickIngredient(ing)}
                    className={`relative flex h-[118px] flex-col items-center rounded-[22px] border-[2.5px] px-1 text-center transition-[colors,transform] active:scale-[.95] ${
                      on ? "border-brand bg-brand-soft shadow-[0_6px_18px_-6px_color-mix(in_oklab,var(--brand)_45%,transparent)]" : "border-transparent bg-white shadow-[0_3px_10px_rgb(42_26_18/0.06)]"
                    } ${shake === ing.key ? "byo-shake" : ""} ${tipId === "tipBun" && !on ? "byo-pulse-ring" : ""}`}
                  >
                    {on && (
                      <span className="byo-pop absolute end-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-brand text-brand-ink">
                        <Check size={13} strokeWidth={3} aria-hidden="true" />
                      </span>
                    )}
                    {/* Art pinned to the top so every card in a row lines up; a long name wraps to two lines. */}
                    <IngredientArt asset={ing.asset ?? ing.asset_top} className="mt-2 h-[54px] w-[92px] shrink-0" />
                    <span className="flex min-h-0 flex-1 flex-col items-center justify-center">
                      <span className="line-clamp-2 text-sm font-bold leading-[1.15]">{pick(ing.name)}</span>
                      <span className="text-xs text-muted">{ing.price > 0 ? money(ing.price, { sign: true }) : " "}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            {step.count && <ProteinExtras cat={cat} builder={builder} step={step} />}
          </>
        )}
      </div>

      {/* Upsell offer */}
      {offer && (
        <div className="byo-toast fixed inset-x-0 bottom-[calc(var(--safe-bottom)+92px)] z-30 mx-auto flex w-[calc(100%-32px)] max-w-[calc(28rem-32px)] items-center gap-2.5 rounded-[18px] bg-ink px-3.5 py-3 text-paper shadow-xl">
          <Sparkles size={20} className="shrink-0 text-gold" aria-hidden="true" />
          <span className="flex-1 text-sm font-medium">{fillMessage(pick(offer.rule.message), offer.values, (m) => money(m))}</span>
          <button type="button" onClick={() => setOffer(null)} className="h-9 rounded-full px-2.5 text-xs text-paper/70">
            {t("order.noThanks")}
          </button>
          <button type="button" onClick={acceptOffer} className="h-9 rounded-full bg-brand px-3.5 text-sm font-bold text-brand-ink">
            {t("order.sure")}
          </button>
        </div>
      )}

      {/* Bottom bar */}
      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-md bg-[linear-gradient(transparent,var(--paper)_28%)] px-4 pb-[calc(var(--safe-bottom)+14px)] pt-6">
        <button
          type="button"
          onClick={next}
          className="flex h-14 w-full items-center justify-between rounded-full bg-ink pe-2 ps-5 text-base font-bold text-paper shadow-lg active:scale-[.98]"
        >
          <span className="truncate">
            {isLast
              ? draft.editingId
                ? t("order.saveChanges")
                : t("order.addToCart")
              : t("order.next", { step: pick(steps[stepIdx + 1]?.title).replace(/[؟?]$/, "") })}
          </span>
          <span key={total} className="byo-tick flex h-11 shrink-0 items-center rounded-full bg-white/12 px-4">
            {money(total)}
          </span>
        </button>
      </div>
    </div>
  );
}

function ProteinExtras({ cat, builder, step }: { cat: Catalog; builder: BuilderT; step: BuilderStep }) {
  const { t, pick } = useT();
  const draft = useCart((s) => s.draft)!;
  const setDraftState = useCart((s) => s.setDraftState);
  const s = draft.state;
  const n = proteinCount(cat, s);
  const main = proteinLayers(cat, s)[0];
  const mainKey = main ? cat.byAsset.get(main.asset)?.ingredient.key : undefined;
  const dn = step.doneness && mainKey && step.doneness.applies_to.includes(mainKey) ? step.doneness : null;
  if (!step.count || n === 0) return null;
  const labels = step.count.labels;
  // Only as many choices as the restaurant allows (e.g. max 2 → single/double).
  const options = labels.ar.slice(0, Math.max(1, step.count.max));
  return (
    <div className="mt-4 flex flex-col gap-3">
      <div className="grid gap-1 rounded-2xl bg-ink/5 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}>
        {options.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={n === i + 1}
            onClick={() => setDraftState(setProteinCount(cat, builder, s, i + 1))}
            className={`h-11 rounded-xl text-sm font-bold ${n === i + 1 ? "bg-ink text-paper" : "text-ink"}`}
          >
            {pick({ ar: labels.ar[i]!, en: labels.en[i]! })}
          </button>
        ))}
      </div>
      {dn && (
        <div>
          <div className="mb-1.5 text-xs font-bold text-muted">{t("order.doneness")}</div>
          <div className="flex gap-2">
            {dn.options.map((o) => (
              <button
                key={o.key}
                type="button"
                aria-pressed={(s.doneness ?? dn.options[0]?.key) === o.key}
                onClick={() => setDraftState(setDoneness(s, o.key))}
                className={`h-11 flex-1 rounded-full text-sm font-bold ${
                  (s.doneness ?? dn.options[0]?.key) === o.key ? "bg-brand text-brand-ink" : "bg-white ring-1 ring-line"
                }`}
              >
                {pick({ ar: o.ar, en: o.en })}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MealStep({ cat }: { cat: Catalog }) {
  const { t, pick, money } = useT();
  const draft = useCart((s) => s.draft)!;
  const patchDraft = useCart((s) => s.patchDraft);
  const combos = cat.data.combos;
  return (
    <div className="flex flex-col gap-3">
      {combos.map((c) => {
        const on = draft.combo === c.key;
        return (
          <div key={c.key} className="relative overflow-hidden rounded-[22px] bg-ink p-4 text-paper">
            {c.saves > 0 && <div className="text-xs font-bold text-gold">{t("order.mealSaves", { saves: money(c.saves) })}</div>}
            <b className="mt-0.5 block text-lg">{pick(c.name)}</b>
            <div className="text-sm text-paper/75">{money(c.price, { sign: true })}</div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => patchDraft({ combo: c.key })}
                className={`h-11 flex-1 rounded-full text-sm font-bold ${on ? "bg-brand text-brand-ink" : "bg-white/12"}`}
              >
                {on && <Check size={16} className="me-1 inline" aria-hidden="true" />}
                {t("order.mealYes")}
              </button>
              <button
                type="button"
                aria-pressed={!draft.combo}
                onClick={() => patchDraft({ combo: null })}
                className={`h-11 flex-1 rounded-full text-sm font-bold ${!draft.combo ? "bg-white text-ink" : "bg-white/12"}`}
              >
                {t("order.mealNo")}
              </button>
            </div>
          </div>
        );
      })}
      <label className="card block p-4">
        <span className="label">{t("order.nameLabel")}</span>
        <input
          className="field"
          value={draft.name}
          maxLength={24}
          placeholder={t("order.namePlaceholder")}
          onChange={(e) => patchDraft({ name: e.target.value })}
          onBlur={(e) => patchDraft({ name: cleanCustomerText(e.target.value) })}
          enterKeyHint="done"
        />
        <span className="mt-1.5 block text-xs text-muted">{t("order.nameHint")}</span>
      </label>
    </div>
  );
}
