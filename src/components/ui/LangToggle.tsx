"use client";

import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";

export function LangToggle({ tone = "light" }: { tone?: "light" | "dark" }) {
  const { t } = useT();
  const toggle = useDemo((s) => s.toggleLocale);
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t("common.switchLangLabel")}
      className={`h-11 min-w-11 rounded-full px-4 text-sm font-bold active:scale-95 ${
        tone === "light" ? "border-[1.5px] border-ink/15 bg-white text-ink" : "bg-white/10 text-white"
      }`}
    >
      {t("common.switchLang")}
    </button>
  );
}
