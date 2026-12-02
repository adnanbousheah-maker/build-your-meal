"use client";

import { useCallback, useState } from "react";
import { Lightbulb, X } from "lucide-react";
import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useUi } from "@/lib/ui";
import { useCatalog } from "@/lib/catalog";
import { stackBuilder, type Catalog } from "@/engine/catalog";
import { assetsOf, defaultBurger } from "@/engine/stack";
import { expandLayers, runs } from "@/engine/training/score";
import { assignedCount, removeRecipe, uniqueKey } from "@/engine/recipeEdit";
import type { I18nText, TrainingRecipe } from "@/engine/types";
import { BurgerStack } from "@/components/pack/BurgerStack";
import { BiField, DeleteButton, NumberField, Panel } from "../ui";
import { LayerEditor, withUids, withoutUids } from "./layers/LayerEditor";
import { ListDetail, SaveRow } from "./layers/ListDetail";

/** Training recipes: the exact build order (with quantities and tips) staff must follow. */
export function RecipesEditor() {
  const { t, pick } = useT();
  const cat = useCatalog();
  const data = useDemo((s) => s.data);
  const updateData = useDemo((s) => s.updateData);
  const toast = useUi((s) => s.toast);
  const builder = stackBuilder(data);
  const recipes = data.training.recipes.filter((r) => r.builder === builder?.key);
  const [selected, setSelected] = useState<string | null>(null);
  if (!cat || !builder) return null;
  const current = recipes.find((r) => r.key === selected) ?? null;

  const add = () => {
    const key = uniqueKey("recipe", data.training.recipes.map((r) => r.key), Math.random, "recipe");
    const layers = runs(assetsOf(defaultBurger(cat, builder))).map(({ asset, qty }) => ({ asset, qty }));
    const r = updateData((d) => {
      d.training.recipes.push({ key, builder: builder.key, name: { ar: t("editorsB.newRecipeName"), en: "New recipe" }, layers });
    });
    if (!r.ok) toast(r.error, "bad");
    else {
      setSelected(key);
      toast(t("editorsB.added"));
    }
  };

  return (
    <ListDetail
      hint={t("editorsB.recipesHint")}
      selected={current ? current.key : null}
      onSelect={setSelected}
      onAdd={add}
      addLabel={t("editorsB.newRecipe")}
      items={recipes.map((r) => {
        const n = assignedCount(data, r.key);
        return {
          key: r.key,
          title: pick(r.name),
          subtitle: `${t("editorsB.layerCount", { n: expandLayers(r).length })} · ${n ? t("editorsB.assignedTo", { n }) : t("editorsB.assignedNone")}`,
          thumb: <BurgerStack layers={expandLayers(r)} width={56} maxHeight={50} />,
        };
      })}
    >
      {current ? (
        <RecipeForm key={current.key} cat={cat} recipe={current} onDeleted={() => setSelected(null)} />
      ) : (
        <Panel>
          <p className="text-muted">{t("editorsB.pickToEdit")}</p>
        </Panel>
      )}
    </ListDetail>
  );
}

interface Row {
  asset: string;
  qty: number;
  tip?: I18nText;
  uid: number;
}
interface Draft {
  name: I18nText;
  layers: Row[];
}

const toDraft = (r: TrainingRecipe): Draft => ({ name: r.name, layers: withUids(r.layers ?? []) });
const clean = (d: Draft) => ({
  name: d.name,
  layers: withoutUids(d.layers).map((l) => (l.tip && (l.tip.ar.trim() || l.tip.en.trim()) ? l : { asset: l.asset, qty: l.qty })),
});
const same = (a: Draft, b: Draft) => JSON.stringify(clean(a)) === JSON.stringify(clean(b));

function RecipeForm({ cat, recipe, onDeleted }: { cat: Catalog; recipe: TrainingRecipe; onDeleted: () => void }) {
  const { t, pick } = useT();
  const updateData = useDemo((s) => s.updateData);
  const toast = useUi((s) => s.toast);
  const [original, setOriginal] = useState(() => toDraft(recipe));
  const [draft, setDraft] = useState(original);
  const presets = cat.data.presets.filter((p) => p.builder === recipe.builder);
  const dirty = !same(draft, original);
  const repeat = useCallback((r: Row) => r.qty, []);

  const save = () => {
    const c = clean(draft);
    const r = updateData((d) => {
      const x = d.training.recipes.find((y) => y.key === recipe.key);
      if (!x) return;
      x.name = c.name;
      x.layers = c.layers;
    });
    if (!r.ok) toast(r.error, "bad");
    else {
      setOriginal(draft);
      toast(t("editorsB.saved"));
    }
  };

  const remove = () => {
    const r = updateData((d) => removeRecipe(d, recipe.key));
    if (!r.ok) toast(r.error, "bad");
    else {
      toast(t("editorsB.deleted"));
      onDeleted();
    }
  };

  const fromPreset = (key: string) => {
    const p = presets.find((x) => x.key === key);
    if (!p) return;
    setDraft({ ...draft, layers: withUids(runs(p.layers).map(({ asset, qty }) => ({ asset, qty }))) });
  };

  return (
    <Panel title={pick(draft.name) || "—"} actions={<DeleteButton label={t("editorsB.deleteRecipe")} onConfirm={remove} />}>
      <div className="flex flex-col gap-4">
        <BiField label={t("editorsB.recipeName")} value={draft.name} maxLength={32} onChange={(name) => setDraft({ ...draft, name })} />
        {presets.length > 0 && (
          <label className="block">
            <span className="label">{t("editorsB.fromPreset")}</span>
            <select className="field appearance-none" value="" onChange={(e) => fromPreset(e.target.value)}>
              <option value="">{t("editorsB.fromPresetPick")}</option>
              {presets.map((p) => (
                <option key={p.key} value={p.key}>
                  {pick(p.name)}
                </option>
              ))}
            </select>
          </label>
        )}
        <div>
          <h3 className="mb-2 font-bold">{t("editorsB.layers")}</h3>
          <LayerEditor<Row>
            cat={cat}
            items={draft.layers}
            onChange={(layers) => setDraft({ ...draft, layers })}
            make={(asset, uid) => ({ asset, qty: 1, uid })}
            repeat={repeat}
            renderExtra={(row, _i, update) => (
              <div className="flex flex-col gap-2">
                <div className="flex items-end gap-2">
                  <div className="w-36">
                    <NumberField label={t("editorsB.qty")} value={row.qty} min={1} max={6} onChange={(qty) => update({ qty })} />
                  </div>
                  {!row.tip ? (
                    <button
                      type="button"
                      onClick={() => update({ tip: { ar: "", en: "" } })}
                      className="flex h-12 items-center gap-1.5 rounded-2xl px-3 text-sm font-bold text-brand-text"
                    >
                      <Lightbulb size={16} aria-hidden="true" />
                      {t("editorsB.addTip")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => update({ tip: undefined })}
                      className="flex h-12 items-center gap-1.5 rounded-2xl px-3 text-sm font-bold text-muted"
                    >
                      <X size={16} aria-hidden="true" />
                      {t("editorsB.removeTip")}
                    </button>
                  )}
                </div>
                {row.tip && <BiField label={t("editorsB.tip")} value={row.tip} maxLength={160} multiline onChange={(tip) => update({ tip })} />}
              </div>
            )}
          />
        </div>
        <p className="text-xs text-muted">{t("editorsB.deleteRecipeHint")}</p>
        <SaveRow dirty={dirty} canSave={draft.layers.length > 0} onSave={save} onReset={() => setDraft(original)} />
      </div>
    </Panel>
  );
}
