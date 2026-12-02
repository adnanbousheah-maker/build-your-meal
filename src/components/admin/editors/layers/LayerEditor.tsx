"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, Plus, X } from "lucide-react";
import { useT } from "@/i18n";
import type { Catalog } from "@/engine/catalog";
import type { Layer } from "@/engine/stack";
import { insertIndex, moveItem, pickableLayers } from "@/engine/recipeEdit";
import { useHeight } from "@/lib/hooks";
import { Stage } from "@/components/builder/Stage";
import { IngredientArt } from "@/components/order/parts";

export interface LayerRow {
  asset: string;
  /** Stable row id (only the changed layer animates on the stage). */
  uid: number;
}

/** Give rows stable ids (use in a state initializer). */
export function withUids<T extends { asset: string }>(rows: readonly T[]): (T & { uid: number })[] {
  return rows.map((r, i) => ({ ...r, uid: i + 1 }));
}

/** Drop the ids before saving. */
export function withoutUids<T extends LayerRow>(rows: readonly T[]): Omit<T, "uid">[] {
  return rows.map((r) => {
    const rest: Partial<T> = { ...r };
    delete rest.uid;
    return rest as Omit<T, "uid">;
  });
}

interface Props<T extends LayerRow> {
  cat: Catalog;
  items: T[];
  onChange: (items: T[]) => void;
  /** A new row for a picked layer (the editor sets its uid). */
  make: (asset: string, uid: number) => T;
  /** How many times a row repeats on the stage (recipe qty). */
  repeat?: (item: T) => number;
  /** Extra controls under a row (qty, tip…). */
  renderExtra?: (item: T, index: number, update: (patch: Partial<T>) => void) => ReactNode;
}

/**
 * Edit a burger's layers on the real stage: the list reads like the burger
 * (top layer first), arrows move a layer up/down the burger, and the picker
 * drops new layers just under the top bun.
 */
export function LayerEditor<T extends LayerRow>({ cat, items, onChange, make, repeat, renderExtra }: Props<T>) {
  const { t, pick, num } = useT();
  const [picker, setPicker] = useState(false);
  const [stageRef, stageH] = useHeight<HTMLDivElement>();
  const builder = cat.data.builders.find((b) => b.kind === "stack");

  const add = (asset: string) => {
    const at = insertIndex(cat.manifest, items.map((i) => i.asset), asset);
    const uid = Math.max(0, ...items.map((i) => i.uid)) + 1;
    const next = [...items];
    next.splice(at, 0, { ...make(asset, uid), uid });
    onChange(next);
  };
  const move = (from: number, to: number) => onChange(moveItem(items, from, to));
  const remove = (i: number) => onChange(items.filter((_, k) => k !== i));
  const update = (i: number, patch: Partial<T>) => onChange(items.map((it, k) => (k === i ? { ...it, ...patch } : it)));

  const stageLayers = useMemo<Layer[]>(
    () => items.flatMap((it) => Array.from({ length: Math.max(1, repeat?.(it) ?? 1) }, (_, k) => ({ id: it.uid * 100 + k, asset: it.asset }))),
    [items, repeat],
  );
  const choices = useMemo(() => pickableLayers(cat.manifest, cat.data), [cat]);
  const nameOf = (asset: string) => pick(cat.manifest.burger[asset]?.name) || asset;

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(200px,240px)_1fr]">
      <div
        ref={stageRef}
        className="relative h-[260px] self-start overflow-hidden rounded-[20px] bg-[radial-gradient(circle_at_50%_40%,#fff,color-mix(in_oklab,var(--brand)_14%,var(--paper)))] md:sticky md:top-28 md:h-[340px]"
        aria-label={t("editorsB.preview")}
      >
        <div className="absolute inset-x-0 bottom-4 flex justify-center">
          <Stage layers={stageLayers} stage={builder?.stage_asset} width={190} maxHeight={Math.max(120, stageH - 30)} gapMs={60} />
        </div>
      </div>

      <div className="min-w-0">
        <p className="mb-2 text-sm text-muted">{t("editorsB.layersHint")}</p>
        {items.length === 0 && <p className="rounded-2xl bg-ink/5 p-4 text-sm text-muted">{t("editorsB.noLayers")}</p>}
        <ol className="flex flex-col gap-2">
          {items
            .map((it, i) => ({ it, i }))
            .reverse()
            .map(({ it, i }) => (
              <li key={it.uid} className="rounded-2xl bg-paper p-2 ring-1 ring-line">
                <div className="flex items-center gap-2">
                  <span className="w-6 shrink-0 text-center text-xs font-bold text-muted tabular-nums">{num(i + 1)}</span>
                  <IngredientArt asset={it.asset} className="h-8 w-14 shrink-0" />
                  <span className="min-w-0 flex-1 text-sm font-bold leading-tight [overflow-wrap:anywhere]">{nameOf(it.asset)}</span>
                  <button
                    type="button"
                    onClick={() => move(i, i + 1)}
                    disabled={i === items.length - 1}
                    aria-label={`${t("editorsB.moveUp")} · ${nameOf(it.asset)}`}
                    className="grid size-9 place-items-center rounded-full bg-white ring-1 ring-line disabled:opacity-30"
                  >
                    <ChevronUp size={17} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, i - 1)}
                    disabled={i === 0}
                    aria-label={`${t("editorsB.moveDown")} · ${nameOf(it.asset)}`}
                    className="grid size-9 place-items-center rounded-full bg-white ring-1 ring-line disabled:opacity-30"
                  >
                    <ChevronDown size={17} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    aria-label={`${t("editorsB.removeLayer")} · ${nameOf(it.asset)}`}
                    className="grid size-9 place-items-center rounded-full bg-bad/10 text-bad"
                  >
                    <X size={17} aria-hidden="true" />
                  </button>
                </div>
                {renderExtra && <div className="mt-2 ps-8">{renderExtra(it, i, (patch) => update(i, patch))}</div>}
              </li>
            ))}
        </ol>

        <button
          type="button"
          onClick={() => setPicker((v) => !v)}
          aria-expanded={picker}
          className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-dashed border-brand/50 text-sm font-bold text-brand-text"
        >
          <Plus size={16} aria-hidden="true" />
          {picker ? t("editorsB.closePicker") : t("editorsB.addLayer")}
        </button>
        {picker && (
          <div className="byo-toast mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6">
            {choices.map((asset) => (
              <button
                key={asset}
                type="button"
                onClick={() => add(asset)}
                className="flex h-[76px] flex-col items-center justify-center gap-1 rounded-2xl bg-white px-1 text-center text-xs font-bold leading-tight ring-1 ring-line active:scale-95"
              >
                <IngredientArt asset={asset} className="h-7 w-16" />
                <span className="line-clamp-2">{nameOf(asset)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
