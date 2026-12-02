"use client";

import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useUi } from "@/lib/ui";
import { updateBuilder } from "@/engine/menuEdit";
import { BiField, MoneyField, Panel } from "../ui";
import { StepCard } from "./steps/StepCard";
import { CombosPanel, SidesPanel } from "./steps/CombosSides";

/** خطوات البناء: the burger's name and base price, its steps in order, meals and sides. */
export function StepsEditor() {
  const { t } = useT();
  const builder = useDemo((s) => s.data.builders.find((b) => b.kind === "stack"));
  const updateData = useDemo((s) => s.updateData);
  const toast = useUi((s) => s.toast);
  if (!builder) return null;

  const patch = (p: Parameters<typeof updateBuilder>[2]) => {
    const r = updateData((d) => updateBuilder(d, builder.key, p));
    if (!r.ok) toast(r.error, "bad");
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1.2fr_1fr]">
      <div className="flex flex-col gap-4">
        <Panel title={t("editorsA.builderTitle")}>
          <div className="flex flex-col gap-3">
            <BiField label={t("editorsA.builderName")} value={builder.name} onChange={(name) => patch({ name })} maxLength={40} />
            <div className="sm:max-w-xs">
              <MoneyField label={t("editorsA.basePrice")} value={builder.base_price} onChange={(base_price) => patch({ base_price })} />
              <span className="mt-1 block text-xs text-muted">{t("editorsA.basePriceHint")}</span>
            </div>
          </div>
        </Panel>
        <Panel title={t("editorsA.stepsTitle")} hint={t("editorsA.stepsHint")}>
          <ol className="flex flex-col gap-2">
            {builder.steps.map((step, i) => (
              <StepCard key={step.key} builder={builder} step={step} index={i} count={builder.steps.length} />
            ))}
          </ol>
        </Panel>
      </div>
      <div className="flex flex-col gap-4">
        <CombosPanel />
        <SidesPanel />
      </div>
    </div>
  );
}
