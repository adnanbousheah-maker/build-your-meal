"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useT } from "@/i18n";
import { validateExpr } from "@/engine/expr";
import { unknownVariables } from "@/engine/recipeEdit";

/** Is an expression usable? (parse errors block saving; unknown names only warn) */
export function exprOk(src: string): boolean {
  return src.trim() !== "" && validateExpr(src) === null;
}

/** Condition input with live validation against the variables available. */
export function ExprField({ value, onChange, vars, items = false }: { value: string; onChange: (v: string) => void; vars: readonly string[]; items?: boolean }) {
  const { t } = useT();
  const error = value.trim() === "" ? "—" : validateExpr(value);
  const unknown = error ? [] : unknownVariables(value, vars);
  return (
    <div>
      <span className="label">{t("editorsB.when")}</span>
      <input
        dir="ltr"
        lang="en"
        spellCheck={false}
        autoCapitalize="off"
        className={`field font-mono text-sm ${error ? "border-bad" : ""}`}
        value={value}
        maxLength={200}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="mt-1.5 flex flex-col gap-1 text-xs" role="status">
        {error ? (
          <span className="flex items-center gap-1 font-bold text-bad">
            <AlertTriangle size={14} aria-hidden="true" />
            {t("editorsB.exprError", { error })}
          </span>
        ) : unknown.length ? (
          <span className="flex items-center gap-1 font-bold text-[#B45309]">
            <AlertTriangle size={14} aria-hidden="true" />
            {t("editorsB.exprUnknown", { list: unknown.join(", ") })}
          </span>
        ) : (
          <span className="flex items-center gap-1 font-bold text-ok">
            <CheckCircle2 size={14} aria-hidden="true" />
            {t("editorsB.exprOk")}
          </span>
        )}
        <span className="text-muted" dir="auto">
          {t("editorsB.exprVars", { list: vars.join(", ") })}
          {items ? ` · ${t("editorsB.exprItems")}` : ""}
        </span>
      </div>
    </div>
  );
}
