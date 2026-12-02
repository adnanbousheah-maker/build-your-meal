"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Plus, Sparkles } from "lucide-react";
import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useUi } from "@/lib/ui";
import { useCatalog } from "@/lib/catalog";
import { stackBuilder, type Catalog } from "@/engine/catalog";
import { fromLayers } from "@/engine/stack";
import { funTitle } from "@/engine/titles";
import { moveItem, TITLE_VARS, uniqueKey, unknownPlaceholders, upsellPlaceholders, upsellVars } from "@/engine/recipeEdit";
import type { FunTitle, UpsellRule } from "@/engine/types";
import { BurgerStack } from "@/components/pack/BurgerStack";
import { Toggle } from "@/components/ui/Toggle";
import { BiField, DeleteButton, Panel } from "../ui";
import { SaveRow } from "./layers/ListDetail";
import { ExprField, exprOk } from "./offers/ExprField";

/** Upsell messages and fun titles. */
export function OffersEditor() {
  const cat = useCatalog();
  const rules = useDemo((s) => s.data.upsell_rules);
  const titles = useDemo((s) => s.data.fun_titles);
  if (!cat) return null;
  return (
    <div className="flex flex-col gap-4">
      <UpsellsPanel key={JSON.stringify(rules)} cat={cat} rules={rules} />
      <TitlesPanel key={JSON.stringify(titles)} cat={cat} titles={titles} />
    </div>
  );
}

function UpsellsPanel({ cat, rules }: { cat: Catalog; rules: UpsellRule[] }) {
  const { t, pick } = useT();
  const updateData = useDemo((s) => s.updateData);
  const toast = useUi((s) => s.toast);
  const [draft, setDraft] = useState(rules);
  const builder = stackBuilder(cat.data);
  const dirty = JSON.stringify(draft) !== JSON.stringify(rules);
  const valid = draft.every((r) => exprOk(r.trigger.when));
  const stepName = (key?: string) => pick(builder?.steps.find((s) => s.key === key)?.title).replace(/[؟?]$/, "") || key || "";

  const set = (i: number, patch: Partial<UpsellRule>) => setDraft(draft.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  const summary = (r: UpsellRule) => {
    const ev =
      r.trigger.event === "step_completed"
        ? t("editorsB.ev_step_completed", { step: stepName(r.trigger.step) })
        : r.trigger.event === "cart_changed"
          ? t("editorsB.ev_cart_changed")
          : t("editorsB.ev_before_checkout");
    const { action, value } = r.offer;
    const of =
      action === "set_count"
        ? t("editorsB.of_set_count", { n: Number(value) })
        : action === "suggest_item"
          ? t("editorsB.of_suggest_item", { item: pick(cat.data.sides.find((s) => s.key === value)?.name) || String(value) })
          : action === "open_step"
            ? t("editorsB.of_open_step", { step: stepName(String(value)) })
            : t("editorsB.of_other", { action });
    return `${ev} · ${of}`;
  };

  const save = () => {
    const r = updateData((d) => {
      d.upsell_rules = draft;
    });
    if (!r.ok) toast(r.error, "bad");
    else toast(t("editorsB.saved"));
  };

  return (
    <Panel title={t("editorsB.upsells")} hint={t("editorsB.upsellsHint")}>
      <ul className="flex flex-col gap-3">
        {draft.map((r, i) => {
          const allowed = upsellPlaceholders(r);
          const bad = [...new Set([...unknownPlaceholders(r.message.ar, allowed), ...unknownPlaceholders(r.message.en, allowed)])];
          const on = r.enabled !== false;
          return (
            <li key={r.key} className={`rounded-2xl p-3.5 ring-1 ring-line ${on ? "bg-paper" : "bg-ink/5 opacity-80"}`}>
              <div className="mb-2 flex items-start gap-2 text-sm font-bold">
                <Sparkles size={16} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
                <span>{summary(r)}</span>
              </div>
              <Toggle checked={on} onChange={(enabled) => set(i, { enabled })} label={on ? t("editorsB.enabled") : t("editorsB.disabledLabel")} hint={t("editorsB.enabledHint")} />
              <div className="mt-3">
                <BiField label={t("editorsB.message")} value={r.message} maxLength={90} onChange={(message) => set(i, { message })} />
                <p className="mt-1.5 text-xs text-muted" dir="auto">
                  {allowed.length ? t("editorsB.placeholders", { list: allowed.map((p) => `{${p}}`).join(" ") }) : null}
                </p>
                {bad.length > 0 && (
                  <p className="mt-1 text-xs font-bold text-[#B45309]" dir="auto">
                    {t("editorsB.badPlaceholders", { list: bad.map((p) => `{${p}}`).join(" ") })}
                  </p>
                )}
              </div>
              <details className="mt-3 rounded-xl bg-white p-3 ring-1 ring-line" open={!exprOk(r.trigger.when)}>
                <summary className="cursor-pointer text-sm font-bold">{t("editorsB.advanced")}</summary>
                <div className="mt-2">
                  <ExprField
                    value={r.trigger.when}
                    vars={upsellVars(r.trigger.event)}
                    onChange={(when) => set(i, { trigger: { ...r.trigger, when } })}
                  />
                </div>
              </details>
            </li>
          );
        })}
      </ul>
      <div className="mt-4">
        <SaveRow dirty={dirty} canSave={valid} onSave={save} onReset={() => setDraft(rules)} />
      </div>
    </Panel>
  );
}

function TitlesPanel({ cat, titles }: { cat: Catalog; titles: FunTitle[] }) {
  const { t, pick, num } = useT();
  const updateData = useDemo((s) => s.updateData);
  const toast = useUi((s) => s.toast);
  const [draft, setDraft] = useState(titles);
  const builder = stackBuilder(cat.data);
  const presets = cat.data.presets.filter((p) => p.builder === builder?.key);
  const [tryKey, setTryKey] = useState(presets[0]?.key ?? "");
  const dirty = JSON.stringify(draft) !== JSON.stringify(titles);
  const valid = draft.every((x) => exprOk(x.when) && (x.title.ar.trim() || x.title.en.trim()));
  const set = (i: number, patch: Partial<FunTitle>) => setDraft(draft.map((x, k) => (k === i ? { ...x, ...patch } : x)));

  // Live "try it" with the titles being edited (invalid rules simply don't match).
  const tryPreset = presets.find((p) => p.key === tryKey);
  const tried = tryPreset
    ? funTitle(
        { ...cat, data: { ...cat.data, fun_titles: draft.filter((x) => exprOk(x.when)) } },
        fromLayers(tryPreset.layers, tryPreset.builder),
      )
    : null;

  const add = () =>
    setDraft([
      ...draft,
      {
        key: uniqueKey("title", draft.map((x) => x.key), Math.random, "title"),
        when: "protein_count >= 2",
        title: { ar: t("editorsB.newTitleName"), en: "New title" },
      },
    ]);

  const save = () => {
    const r = updateData((d) => {
      d.fun_titles = draft;
    });
    if (!r.ok) toast(r.error, "bad");
    else toast(t("editorsB.saved"));
  };

  return (
    <Panel title={t("editorsB.titles")} hint={t("editorsB.titlesHint")}>
      {presets.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-brand-soft p-3">
          <span className="grid h-14 w-16 place-items-center">{tryPreset && <BurgerStack layers={tryPreset.layers} width={58} maxHeight={52} />}</span>
          <div className="min-w-0 flex-1">
            <label className="block text-xs font-bold text-muted">
              {t("editorsB.tryHint")}
              <select className="field mt-1 h-10 appearance-none text-sm" value={tryKey} onChange={(e) => setTryKey(e.target.value)}>
                {presets.map((p) => (
                  <option key={p.key} value={p.key}>
                    {pick(p.name)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <span key={tried?.key ?? "none"} className="byo-pop rounded-2xl bg-ink px-3 py-1.5 text-sm font-bold text-paper" role="status">
            {tried ? pick(tried.title) : t("editorsB.noTitleMatch")}
          </span>
        </div>
      )}

      <ol className="flex flex-col gap-3">
        {draft.map((x, i) => (
          <li key={x.key} className="rounded-2xl bg-paper p-3.5 ring-1 ring-line">
            <div className="mb-2 flex items-center gap-1.5">
              <span className="grid size-7 place-items-center rounded-full bg-ink text-xs font-bold text-paper">{num(i + 1)}</span>
              <span className="flex-1" />
              <button
                type="button"
                onClick={() => setDraft(moveItem(draft, i, i - 1))}
                disabled={i === 0}
                aria-label={t("editorsB.moveUp")}
                className="grid size-9 place-items-center rounded-full bg-white ring-1 ring-line disabled:opacity-30"
              >
                <ChevronUp size={17} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setDraft(moveItem(draft, i, i + 1))}
                disabled={i === draft.length - 1}
                aria-label={t("editorsB.moveDown")}
                className="grid size-9 place-items-center rounded-full bg-white ring-1 ring-line disabled:opacity-30"
              >
                <ChevronDown size={17} aria-hidden="true" />
              </button>
              <DeleteButton label={t("editorsB.deleteTitle")} onConfirm={() => setDraft(draft.filter((_, k) => k !== i))} />
            </div>
            <div className="flex flex-col gap-3">
              <BiField label={t("editorsB.titleText")} value={x.title} maxLength={32} onChange={(title) => set(i, { title })} />
              <ExprField value={x.when} vars={TITLE_VARS} items onChange={(when) => set(i, { when })} />
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={add}
        className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-dashed border-ink/20 text-sm font-bold"
      >
        <Plus size={16} aria-hidden="true" />
        {t("editorsB.newTitle")}
      </button>
      <div className="mt-4">
        <SaveRow dirty={dirty} canSave={valid} onSave={save} onReset={() => setDraft(titles)} />
      </div>
    </Panel>
  );
}
