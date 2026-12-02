"use client";

import { useMemo, useState } from "react";
import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useUi } from "@/lib/ui";
import { usePack } from "@/lib/packs";
import { packBaseUrl, type AssetOverride, type AssetOverrides, type PackManifest } from "@/engine/pack";
import type { I18nText, Ingredient } from "@/engine/types";
import {
  bunCategories,
  deleteIngredient,
  ingredientAssetKeys,
  ingredientUsage,
  isBunIngredient,
  isUsed,
  newIngredient,
  slugKey,
  stepForCategory,
  upsertIngredient,
} from "@/engine/menuEdit";
import { Toggle } from "@/components/ui/Toggle";
import { BiField, DeleteButton, MoneyField, SelectField } from "../../ui";
import { ImageSlot, effectiveImage } from "./ImageSlot";

const NEW_SINGLE = "custom_new";
const NEW_BOTTOM = "custom_new_bottom";
const NEW_TOP = "custom_new_top";

/** A new ingredient starts with the first bank image of its section (owner can change it). */
function defaultImages(pack: PackManifest, bun: boolean, category: string): Record<string, AssetOverride> {
  const first = (cat: string) => {
    const hit = Object.values(pack.burger).find((m) => m.category === cat);
    return hit ? { url: packBaseUrl(pack.pack_id) + hit.file, height: hit.height, base: hit.base, stack_height: hit.stack_height } : null;
  };
  const out: Record<string, AssetOverride> = {};
  const add = (key: string, ov: AssetOverride | null) => {
    if (ov) out[key] = ov;
  };
  if (bun) {
    add(NEW_BOTTOM, first("bun_bottom"));
    add(NEW_TOP, first("bun_top"));
  } else add(NEW_SINGLE, first(category) ?? first("extra"));
  return out;
}

/**
 * Edit (or create) one ingredient: names, price, extra-portion price,
 * section, visibility and its image(s). Nothing is stored until "Save";
 * the data change goes through the validated `updateData`.
 */
export function IngredientForm({ ingredientKey, initialCategory, onDone }: { ingredientKey: string | null; initialCategory?: string; onDone: () => void }) {
  const { t, pick } = useT();
  const data = useDemo((s) => s.data);
  const storeOverrides = useDemo((s) => s.assetOverrides);
  const updateData = useDemo((s) => s.updateData);
  const setAssetOverride = useDemo((s) => s.setAssetOverride);
  const toast = useUi((s) => s.toast);
  const pack = usePack();

  const existing = ingredientKey ? data.ingredients.find((i) => i.key === ingredientKey) : undefined;
  const builder = data.builders.find((b) => b.kind === "stack");
  const buns = bunCategories(data);

  // Section choices come from the builder steps (labelled with the step title).
  const categories = useMemo(() => {
    const out: { value: string; label: string }[] = [];
    for (const s of builder?.steps ?? []) for (const c of s.categories ?? []) if (!out.some((o) => o.value === c)) out.push({ value: c, label: pick(s.title) });
    for (const i of data.ingredients) if (!out.some((o) => o.value === i.category)) out.push({ value: i.category, label: i.category });
    return out;
  }, [builder, data.ingredients, pick]);

  const [name, setName] = useState<I18nText>(existing?.name ?? { ar: "", en: "" });
  const [price, setPrice] = useState(existing?.price ?? 0);
  const [extra, setExtra] = useState<number | undefined>(existing?.extra_price);
  const [category, setCategory] = useState(existing?.category ?? initialCategory ?? categories.find((c) => !buns.includes(c.value))?.value ?? "extra");
  const [hidden, setHidden] = useState(Boolean(existing?.hidden));
  const [pending, setPending] = useState<Record<string, AssetOverride | null>>(() =>
    existing || !pack ? {} : defaultImages(pack, buns.includes(category), category),
  );

  const bun = existing ? isBunIngredient(existing) : buns.includes(category);
  const slots: { key: string; label: string; bank: string }[] = existing
    ? isBunIngredient(existing)
      ? [
          { key: existing.asset_top!, label: t("editorsA.imageTop"), bank: "bun_top" },
          { key: existing.asset_bottom!, label: t("editorsA.imageBottom"), bank: "bun_bottom" },
        ]
      : [{ key: ingredientAssetKeys(existing)[0]!, label: t("editorsA.image"), bank: existing.category }]
    : bun
      ? [
          { key: NEW_TOP, label: t("editorsA.imageTop"), bank: "bun_top" },
          { key: NEW_BOTTOM, label: t("editorsA.imageBottom"), bank: "bun_bottom" },
        ]
      : [{ key: NEW_SINGLE, label: t("editorsA.image"), bank: category }];

  // Effective overrides = stored + pending edits (null = back to the bank image).
  const effective: AssetOverrides = { ...storeOverrides };
  for (const [k, v] of Object.entries(pending)) {
    if (v) effective[k] = v;
    else delete effective[k];
  }

  // Preview stack: a real bun + patty around the layer being edited.
  const firstBun = data.ingredients.find((i) => isBunIngredient(i) && !i.hidden);
  const patty = data.ingredients.find((i) => i.category === "protein" && !i.hidden && i.asset)?.asset;
  const previewFor = (key: string): string[] => {
    const list = bun
      ? [slots.find((x) => x.bank === "bun_bottom")?.key, patty, slots.find((x) => x.bank === "bun_top")?.key]
      : category === "protein"
        ? [firstBun?.asset_bottom, key, firstBun?.asset_top]
        : [firstBun?.asset_bottom, patty, key, firstBun?.asset_top];
    return list.filter((x): x is string => Boolean(x));
  };

  const usage = existing ? ingredientUsage(data, existing.key) : null;

  const save = () => {
    if (!pack) return;
    if (!name.ar.trim() || !name.en.trim()) {
      toast(t("editorsA.nameRequired"), "bad");
      return;
    }
    if (slots.some((s) => !effectiveImage(pack, s.key, effective[s.key]))) {
      toast(t("editorsA.noImage"), "bad");
      return;
    }
    let ing: Ingredient;
    let remap: Record<string, string> = {};
    if (existing) {
      ing = { ...existing, name: { ar: name.ar.trim(), en: name.en.trim() }, price, category, hidden: hidden || undefined };
      if (extra !== undefined) ing.extra_price = extra;
    } else {
      const key = slugKey(name.en, data.ingredients.map((i) => i.key));
      ing = newIngredient({ key, category, name: { ar: name.ar.trim(), en: name.en.trim() }, price, bun });
      if (hidden) ing.hidden = true;
      if (extra !== undefined) ing.extra_price = extra;
      remap = bun ? { [NEW_BOTTOM]: ing.asset_bottom!, [NEW_TOP]: ing.asset_top! } : { [NEW_SINGLE]: ing.asset! };
    }
    const res = updateData((d) => upsertIngredient(d, ing));
    if (!res.ok) {
      toast(res.error, "bad");
      return;
    }
    for (const s of slots) {
      const key = remap[s.key] ?? s.key;
      if (s.key in pending) setAssetOverride(key, pending[s.key] ?? null);
      else if (!existing && effective[s.key]) setAssetOverride(key, effective[s.key]!);
    }
    toast(t("editorsA.saved"));
    onDone();
  };

  const remove = () => {
    if (!existing) return;
    const res = updateData((d) => deleteIngredient(d, existing.key));
    if (!res.ok) {
      toast(res.error, "bad");
      return;
    }
    for (const k of ingredientAssetKeys(existing)) if (k.startsWith("custom_")) setAssetOverride(k, null);
    toast(t("editorsA.deleted"));
    onDone();
  };

  const step = stepForCategory(builder, category);
  const showExtra = Boolean(step?.count) || extra !== undefined;
  const where = usage
    ? [
        ...(usage.presets.length ? [`${t("editorsA.usedPresets")} (${usage.presets.map(pick).join("، ")})`] : []),
        ...(usage.recipes.length ? [`${t("editorsA.usedRecipes")} (${usage.recipes.map(pick).join("، ")})`] : []),
        ...(usage.steps.length ? [`${t("editorsA.usedDefaults")} (${usage.steps.map(pick).join("، ")})`] : []),
      ].join(" · ")
    : "";

  return (
    <div className="flex flex-col gap-4">
      <BiField label={t("editorsA.name")} value={name} onChange={setName} maxLength={40} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <MoneyField label={t("editorsA.price")} value={price} onChange={setPrice} />
          <span className="mt-1 block text-xs text-muted">{t("editorsA.priceHint")}</span>
        </div>
        {showExtra && <MoneyField label={t("editorsA.extraPrice")} value={extra ?? 0} onChange={setExtra} />}
        <SelectField
          label={t("editorsA.category")}
          value={category}
          options={categories.filter((c) => (existing ? (bun ? buns.includes(c.value) : !buns.includes(c.value)) : true))}
          onChange={(c) => {
            setCategory(c);
            if (!existing && pack) setPending(defaultImages(pack, buns.includes(c), c));
          }}
        />
      </div>
      <Toggle checked={hidden} onChange={setHidden} label={t("editorsA.hiddenLabel")} hint={t("editorsA.hiddenHint")} />

      {pack &&
        slots.map((s) => (
          <ImageSlot
            key={s.key}
            pack={pack}
            assetKey={s.key}
            label={s.label}
            bankCategory={s.bank}
            value={s.key in pending ? pending[s.key] : storeOverrides[s.key]}
            onChange={(ov) => setPending((p) => ({ ...p, [s.key]: ov }))}
            previewKeys={previewFor(s.key)}
            overrides={effective}
          />
        ))}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button type="button" onClick={save} className="btn-primary h-12 flex-1 px-6">
          {t("editorsA.save")}
        </button>
        <button type="button" onClick={onDone} className="btn-ghost h-12">
          {t("editorsA.cancel")}
        </button>
      </div>

      {existing && (
        <div className="border-t border-line pt-3">
          {usage && isUsed(usage) ? (
            <p className="rounded-2xl bg-gold/15 px-3 py-2.5 text-sm">{t("editorsA.usedIn", { where })}</p>
          ) : (
            <DeleteButton onConfirm={remove} label={t("editorsA.delete")} />
          )}
        </div>
      )}
    </div>
  );
}
