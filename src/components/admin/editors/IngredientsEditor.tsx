"use client";

import { useT } from "@/i18n";
import { Panel } from "../ui";

/** Placeholder until this editor is built. */
export function IngredientsEditor() {
  const { t } = useT();
  return (
    <Panel>
      <p className="text-muted">{t("admin.pending")}</p>
    </Panel>
  );
}
