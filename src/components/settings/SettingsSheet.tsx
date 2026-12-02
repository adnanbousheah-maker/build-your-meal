"use client";

import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useUi } from "@/lib/ui";
import { Sheet } from "@/components/ui/Sheet";
import { Toggle } from "@/components/ui/Toggle";
import { BrandForm } from "./BrandForm";
import { DataTools } from "./DataTools";
import type { Locale } from "@/engine/types";

export function SettingsSheet() {
  const { t, locale } = useT();
  const open = useUi((s) => s.settingsOpen);
  const setOpen = useUi((s) => s.setSettingsOpen);
  const setLocale = useDemo((s) => s.setLocale);
  const prefs = useDemo((s) => s.prefs);
  const setPrefs = useDemo((s) => s.setPrefs);

  const langs: { key: Locale; label: string }[] = [
    { key: "ar", label: t("settings.arabic") },
    { key: "en", label: t("settings.english") },
  ];

  return (
    <Sheet open={open} onClose={() => setOpen(false)} title={t("settings.title")} wide>
      <div className="flex flex-col gap-7 pt-1">
        <section>
          <h3 className="mb-2 text-sm font-bold text-muted">{t("common.language")}</h3>
          <div className="grid grid-cols-2 gap-1 rounded-full bg-ink/5 p-1" role="radiogroup">
            {langs.map((l) => (
              <button
                key={l.key}
                type="button"
                role="radio"
                aria-checked={locale === l.key}
                onClick={() => setLocale(l.key)}
                className={`h-12 rounded-full font-bold transition-colors ${locale === l.key ? "bg-white shadow-sm" : "text-muted"}`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-3 text-lg font-bold">{t("settings.brandSection")}</h3>
          <BrandForm />
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="mb-1 text-lg font-bold">{t("settings.prefsSection")}</h3>
          <Toggle
            checked={prefs.fastMode}
            onChange={(v) => setPrefs({ fastMode: v })}
            label={t("settings.fastMode")}
            hint={t("settings.fastModeHint")}
          />
          <Toggle
            checked={prefs.sound}
            onChange={(v) => setPrefs({ sound: v })}
            label={t("settings.sound")}
            hint={t("settings.soundHint")}
          />
        </section>

        <section>
          <h3 className="mb-3 text-lg font-bold">{t("settings.dataSection")}</h3>
          <DataTools />
        </section>
      </div>
    </Sheet>
  );
}
