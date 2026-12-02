"use client";

import { Sparkles } from "lucide-react";
import { useT } from "@/i18n";
import { useUi } from "@/lib/ui";
import { Sheet } from "./Sheet";

/** "No dead buttons": anything not built yet opens this tasteful sheet. */
export function ComingSoonSheet() {
  const { t } = useT();
  const soon = useUi((s) => s.soon);
  const open = useUi((s) => s.soonOpen);
  const close = useUi((s) => s.closeSoon);
  return (
    <Sheet
      open={open}
      onClose={close}
      title={t("soon.title")}
      footer={
        <button type="button" onClick={close} className="btn-primary w-full">
          {t("soon.ok")}
        </button>
      }
    >
      <div className="flex flex-col items-center gap-4 py-2 text-center">
        <div className="byo-pop grid size-20 place-items-center rounded-[26px] bg-brand-soft text-brand-text">
          <Sparkles size={36} aria-hidden="true" />
        </div>
        {soon && <p className="text-lg font-bold">{t(`soon.${soon}`)}</p>}
        <p className="text-muted">{t("soon.body")}</p>
      </div>
    </Sheet>
  );
}
