"use client";

import { Plus } from "lucide-react";
import { translate, useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useUi } from "@/lib/ui";
import type { RestaurantData } from "@/engine/types";
import { deleteCombo, deleteSide, slugKey, upsertCombo, upsertSide } from "@/engine/menuEdit";
import { BiField, DeleteButton, MoneyField, Panel } from "../../ui";

function useApply() {
  const updateData = useDemo((s) => s.updateData);
  const toast = useUi((s) => s.toast);
  return (fn: (d: RestaurantData) => RestaurantData) => {
    const r = updateData(fn);
    if (!r.ok) toast(r.error, "bad");
  };
}

/** Meals (combos): name, price, how much the customer saves. */
export function CombosPanel() {
  const { t } = useT();
  const combos = useDemo((s) => s.data.combos);
  const apply = useApply();
  return (
    <Panel
      title={t("editorsA.combos")}
      hint={t("editorsA.combosHint")}
      actions={
        <button
          type="button"
          className="btn-ghost h-10 px-3 text-[13px]"
          onClick={() =>
            apply((d) =>
              upsertCombo(d, {
                key: slugKey("meal", d.combos.map((c) => c.key)),
                name: { ar: translate("ar", "editorsA.newCombo"), en: translate("en", "editorsA.newCombo") },
                price: 1500,
                saves: 0,
              }),
            )
          }
        >
          <Plus size={15} aria-hidden="true" />
          {t("editorsA.addCombo")}
        </button>
      }
    >
      <ul className="flex flex-col gap-3">
        {combos.map((c) => (
          <li key={c.key} className="flex flex-col gap-3 rounded-2xl border-[1.5px] border-ink/10 p-3">
            <BiField label={t("editorsA.comboName")} value={c.name} onChange={(name) => apply((d) => upsertCombo(d, { ...c, name }))} maxLength={50} />
            <div className="grid grid-cols-2 gap-3">
              <MoneyField label={t("editorsA.comboPrice")} value={c.price} onChange={(price) => apply((d) => upsertCombo(d, { ...c, price }))} />
              <MoneyField label={t("editorsA.comboSaves")} value={c.saves} onChange={(saves) => apply((d) => upsertCombo(d, { ...c, saves }))} />
            </div>
            <div>
              <DeleteButton label={t("editorsA.remove")} onConfirm={() => apply((d) => deleteCombo(d, c.key))} />
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Sides (ع الجنب): items added to the order on their own. */
export function SidesPanel() {
  const { t } = useT();
  const sides = useDemo((s) => s.data.sides);
  const apply = useApply();
  return (
    <Panel
      title={t("editorsA.sides")}
      hint={t("editorsA.sidesHint")}
      actions={
        <button
          type="button"
          className="btn-ghost h-10 px-3 text-[13px]"
          onClick={() =>
            apply((d) =>
              upsertSide(d, { key: slugKey("side", d.sides.map((s) => s.key)), name: { ar: translate("ar", "editorsA.newSide"), en: translate("en", "editorsA.newSide") }, price: 1000 }),
            )
          }
        >
          <Plus size={15} aria-hidden="true" />
          {t("editorsA.addSide")}
        </button>
      }
    >
      <ul className="flex flex-col gap-3">
        {sides.map((s) => (
          <li key={s.key} className="flex flex-col gap-3 rounded-2xl border-[1.5px] border-ink/10 p-3">
            <BiField label={t("editorsA.name")} value={s.name} onChange={(name) => apply((d) => upsertSide(d, { ...s, name }))} maxLength={40} />
            <div className="flex items-end gap-3">
              <div className="min-w-0 flex-1">
                <MoneyField label={t("editorsA.price")} value={s.price} onChange={(price) => apply((d) => upsertSide(d, { ...s, price }))} />
              </div>
              <div className="pb-1">
                <DeleteButton label={t("editorsA.remove")} onConfirm={() => apply((d) => deleteSide(d, s.key))} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
