"use client";

import { useState } from "react";
import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useUi } from "@/lib/ui";
import { useCatalog } from "@/lib/catalog";
import { stackBuilder, type Catalog } from "@/engine/catalog";
import { assetsOf, defaultBurger, fromLayers, validateBurger } from "@/engine/stack";
import { presetPrice } from "@/engine/pricing";
import { uniqueKey } from "@/engine/recipeEdit";
import type { I18nText, Preset } from "@/engine/types";
import { BurgerStack } from "@/components/pack/BurgerStack";
import { Toggle } from "@/components/ui/Toggle";
import { BiField, DeleteButton, Panel } from "../ui";
import { LayerEditor, withUids, withoutUids, type LayerRow } from "./layers/LayerEditor";
import { ListDetail, SaveRow } from "./layers/ListDetail";

/** "Most ordered": the ready-made burgers on the customer home. */
export function PresetsEditor() {
  const { t, pick, money } = useT();
  const cat = useCatalog();
  const data = useDemo((s) => s.data);
  const updateData = useDemo((s) => s.updateData);
  const toast = useUi((s) => s.toast);
  const builder = stackBuilder(data);
  const presets = data.presets.filter((p) => p.builder === builder?.key);
  const [selected, setSelected] = useState<string | null>(null);
  if (!cat || !builder) return null;
  const current = presets.find((p) => p.key === selected) ?? null;

  const add = () => {
    const key = uniqueKey("burger", data.presets.map((p) => p.key), Math.random, "burger");
    const layers = assetsOf(defaultBurger(cat, builder));
    const r = updateData((d) => {
      d.presets.push({ key, builder: builder.key, name: { ar: t("editorsB.newPresetName"), en: "New burger" }, layers });
    });
    if (!r.ok) toast(r.error, "bad");
    else {
      setSelected(key);
      toast(t("editorsB.added"));
    }
  };

  return (
    <ListDetail
      hint={t("editorsB.presetsHint")}
      selected={current ? current.key : null}
      onSelect={setSelected}
      onAdd={add}
      addLabel={t("editorsB.newPreset")}
      items={presets.map((p) => ({
        key: p.key,
        title: pick(p.name),
        subtitle: money(presetPrice(cat, p.layers, p.builder)),
        thumb: <BurgerStack layers={p.layers} width={56} maxHeight={50} />,
        tag: p.badge ? <span className="shrink-0 rounded-full bg-gold/25 px-2 text-[11px] font-bold">{pick(p.badge)}</span> : null,
      }))}
    >
      {current ? (
        <PresetForm key={current.key} cat={cat} preset={current} canDelete={presets.length > 1} onDeleted={() => setSelected(null)} />
      ) : (
        <Panel>
          <p className="text-muted">{t("editorsB.pickToEdit")}</p>
        </Panel>
      )}
    </ListDetail>
  );
}

interface Draft {
  name: I18nText;
  badge: I18nText | null;
  layers: LayerRow[];
}

const toDraft = (p: Preset): Draft => ({ name: p.name, badge: p.badge ?? null, layers: withUids(p.layers.map((asset) => ({ asset }))) });
const same = (a: Draft, b: Draft) => JSON.stringify({ ...a, layers: withoutUids(a.layers) }) === JSON.stringify({ ...b, layers: withoutUids(b.layers) });

function PresetForm({ cat, preset, canDelete, onDeleted }: { cat: Catalog; preset: Preset; canDelete: boolean; onDeleted: () => void }) {
  const { t, pick, money } = useT();
  const updateData = useDemo((s) => s.updateData);
  const toast = useUi((s) => s.toast);
  const builder = stackBuilder(cat.data)!;
  const [original, setOriginal] = useState(() => toDraft(preset));
  const [draft, setDraft] = useState(original);
  const assets = draft.layers.map((l) => l.asset);
  const issues = validateBurger(cat, builder, fromLayers(assets, builder.key));
  const stepName = (key: string) => pick(builder.steps.find((s) => s.key === key)?.title).replace(/[؟?]$/, "");
  const issueText = issues
    .map((i) => (i.kind === "missing" ? t("editorsB.issueMissing", { step: stepName(i.step) }) : t("editorsB.issueTooMany", { step: stepName(i.step), max: i.max })))
    .join(" · ");
  const dirty = !same(draft, original);

  const save = () => {
    const r = updateData((d) => {
      const p = d.presets.find((x) => x.key === preset.key);
      if (!p) return;
      p.name = draft.name;
      p.layers = assets;
      if (draft.badge && (draft.badge.ar || draft.badge.en)) p.badge = draft.badge;
      else delete p.badge;
    });
    if (!r.ok) toast(r.error, "bad");
    else {
      setOriginal(draft);
      toast(t("editorsB.saved"));
    }
  };

  const remove = () => {
    if (!canDelete) {
      toast(t("editorsB.keepOne"), "bad");
      return;
    }
    const r = updateData((d) => {
      d.presets = d.presets.filter((x) => x.key !== preset.key);
    });
    if (!r.ok) toast(r.error, "bad");
    else {
      toast(t("editorsB.deleted"));
      onDeleted();
    }
  };

  return (
    <Panel
      title={pick(draft.name) || "—"}
      hint={`${t("editorsB.price")}: ${money(cat ? presetPrice(cat, assets, builder.key) : 0)}`}
      actions={<DeleteButton label={t("editorsB.deletePreset")} onConfirm={remove} />}
    >
      <div className="flex flex-col gap-4">
        <BiField label={t("editorsB.presetName")} value={draft.name} maxLength={32} onChange={(name) => setDraft({ ...draft, name })} />
        <div className="flex flex-col gap-2">
          <Toggle
            checked={draft.badge !== null}
            onChange={(on) => setDraft({ ...draft, badge: on ? (preset.badge ?? { ar: "الأكثر طلباً", en: "Most ordered" }) : null })}
            label={t("editorsB.badge")}
            hint={t("editorsB.badgeHint")}
          />
          {draft.badge && (
            <BiField label={t("editorsB.badgeText")} value={draft.badge} maxLength={24} onChange={(badge) => setDraft({ ...draft, badge })} />
          )}
        </div>
        <div>
          <h3 className="mb-2 font-bold">{t("editorsB.layers")}</h3>
          <LayerEditor cat={cat} items={draft.layers} onChange={(layers) => setDraft({ ...draft, layers })} make={(asset, uid) => ({ asset, uid })} />
        </div>
        {issues.length > 0 && (
          <p className="rounded-2xl bg-bad/10 px-3.5 py-2.5 text-sm font-bold text-bad" role="status">
            {t("editorsB.issues", { list: issueText })}
          </p>
        )}
        <SaveRow dirty={dirty} canSave={issues.length === 0} onSave={save} onReset={() => setDraft(original)} />
      </div>
    </Panel>
  );
}
