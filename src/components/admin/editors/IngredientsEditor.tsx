"use client";

import { useState } from "react";
import { ChevronLeft, EyeOff, Plus } from "lucide-react";
import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { groupIngredients, isBunIngredient } from "@/engine/menuEdit";
import { IngredientArt } from "@/components/order/parts";
import { Sheet } from "@/components/ui/Sheet";
import { Panel } from "../ui";
import { IngredientForm } from "./ingredients/IngredientForm";

type Editing = { key: string | null; category?: string; nonce: number } | null;

/** المكونات والأسعار: every ingredient grouped by its builder step. */
export function IngredientsEditor() {
  const { t, pick, money } = useT();
  const data = useDemo((s) => s.data);
  const groups = groupIngredients(data);
  const [editing, setEditing] = useState<Editing>(null);
  const [nonce, setNonce] = useState(0);
  // The form stays rendered while the sheet animates closed.
  const [isOpen, setIsOpen] = useState(false);
  const open = (key: string | null, category?: string) => {
    setNonce((n) => n + 1);
    setEditing({ key, category, nonce: nonce + 1 });
    setIsOpen(true);
  };
  const current = editing?.key ? data.ingredients.find((i) => i.key === editing.key) : undefined;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">{t("editorsA.intro")}</p>
        <button type="button" onClick={() => open(null)} className="btn-primary h-11 px-5 text-sm">
          <Plus size={17} aria-hidden="true" />
          {t("editorsA.addIngredient")}
        </button>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {groups.map(({ step, items }) => (
          <Panel
            key={step?.key ?? "_other"}
            title={step ? pick(step.title) : t("editorsA.otherGroup")}
            hint={t("editorsA.itemsCount", { n: items.length })}
            actions={
              step?.categories?.[0] ? (
                <button type="button" onClick={() => open(null, step.categories![0])} className="btn-ghost h-10 px-3 text-[13px]">
                  <Plus size={15} aria-hidden="true" />
                  {t("editorsA.addHere")}
                </button>
              ) : undefined
            }
          >
            <ul className="-mx-1 flex flex-col">
              {items.map((ing) => (
                <li key={ing.key}>
                  <button
                    type="button"
                    onClick={() => open(ing.key)}
                    className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-1 py-1.5 text-start hover:bg-ink/4 active:bg-ink/6"
                  >
                    <span className="grid h-11 w-16 shrink-0 place-items-center rounded-xl bg-paper">
                      <IngredientArt asset={isBunIngredient(ing) ? ing.asset_top : (ing.asset ?? ing.key)} className="h-8 w-14" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <b className={`block truncate ${ing.hidden ? "text-muted" : ""}`}>{pick(ing.name)}</b>
                      {ing.hidden && (
                        <span className="inline-flex items-center gap-1 text-xs text-muted">
                          <EyeOff size={12} aria-hidden="true" />
                          {t("editorsA.hidden")}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-sm font-bold tabular-nums">
                      {ing.price > 0 ? money(ing.price, { sign: true }) : t("editorsA.free")}
                    </span>
                    <ChevronLeft size={18} className="shrink-0 text-muted ltr:rotate-180" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        ))}
      </div>

      <Sheet
        open={isOpen}
        onClose={() => setIsOpen(false)}
        wide
        title={current ? t("editorsA.editTitle", { name: pick(current.name) }) : t("editorsA.newTitle")}
      >
        {editing && (
          <IngredientForm
            key={`${editing.key ?? "new"}-${editing.nonce}`}
            ingredientKey={editing.key}
            initialCategory={editing.category}
            onDone={() => setIsOpen(false)}
          />
        )}
      </Sheet>
    </div>
  );
}
