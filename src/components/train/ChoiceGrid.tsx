"use client";

import { useT } from "@/i18n";
import type { Catalog } from "@/engine/catalog";
import { IngredientArt } from "@/components/order/parts";

/** Layer buttons for training (each is one pack layer, e.g. "bottom bun"). */
export function ChoiceGrid({
  cat,
  choices,
  onPick,
  shake,
  disabled,
}: {
  cat: Catalog;
  choices: readonly string[];
  onPick: (asset: string) => void;
  shake?: string | null;
  disabled?: boolean;
}) {
  const { pick } = useT();
  return (
    <div className="grid grid-cols-4 gap-2">
      {choices.map((asset) => (
        <button
          key={asset}
          type="button"
          disabled={disabled}
          onClick={() => onPick(asset)}
          className={`flex h-[84px] flex-col items-center justify-center gap-1.5 rounded-[18px] bg-night-2 px-1 text-center text-xs font-bold leading-tight active:scale-[.95] disabled:opacity-50 ${
            shake === asset ? "byo-shake ring-2 ring-bad-soft" : ""
          }`}
        >
          <IngredientArt asset={asset} className="h-7 w-[66px]" />
          <span className="line-clamp-2">{pick(cat.manifest.burger[asset]?.name) || asset}</span>
        </button>
      ))}
    </div>
  );
}
