"use client";

import { RefreshCw, Trash2 } from "lucide-react";
import { useT } from "@/i18n";
import { useUi } from "@/lib/ui";
import { regenerateHistory } from "@/lib/history";
import { useOrders } from "@/store/orders";
import { useTraining } from "@/store/training";
import { useCatalog } from "@/lib/catalog";
import { BrandForm } from "@/components/settings/BrandForm";
import { DataTools } from "@/components/settings/DataTools";
import { Panel } from "./ui";

export function BrandSection() {
  return (
    <Panel>
      <BrandForm />
    </Panel>
  );
}

export function DataSection() {
  const { t } = useT();
  const cat = useCatalog();
  const toast = useUi((s) => s.toast);
  const clearOrders = useOrders((s) => s.clearLive);
  const clearTraining = useTraining((s) => s.clearLive);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title={t("admin.history")} hint={t("admin.regenHint")}>
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            className="btn-dark h-12"
            onClick={() => {
              if (!cat) return;
              regenerateHistory(cat, Math.floor(Math.random() * 1e9));
              toast(t("admin.regenDone"));
            }}
          >
            <RefreshCw size={18} aria-hidden="true" />
            {t("admin.regen")}
          </button>
          <button
            type="button"
            className="btn-ghost h-12"
            onClick={() => {
              clearOrders();
              clearTraining();
              toast(t("admin.clearLiveDone"));
            }}
          >
            <Trash2 size={18} aria-hidden="true" />
            {t("admin.clearLive")}
          </button>
        </div>
      </Panel>
      <Panel title={t("settings.dataSection")} hint={t("admin.dataHint")}>
        <DataTools />
      </Panel>
    </div>
  );
}
