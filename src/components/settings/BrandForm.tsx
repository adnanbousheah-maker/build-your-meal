"use client";

import { useRef } from "react";
import { Check, ImageUp, RotateCcw } from "lucide-react";
import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { BRAND_SWATCHES } from "@/lib/color";
import { CURRENCIES } from "@/engine/i18n";
import { fileToSquareDataUrl } from "@/lib/image";
import { BrandMark } from "@/components/ui/BrandMark";
import { useUi } from "@/lib/ui";

/** Restaurant identity. Every change applies live to the whole app. */
export function BrandForm() {
  const { t, locale } = useT();
  const r = useDemo((s) => s.data.restaurant);
  const update = useDemo((s) => s.updateRestaurant);
  const setColor = useDemo((s) => s.setPrimaryColor);
  const setCurrency = useDemo((s) => s.setCurrency);
  const toast = useUi((s) => s.toast);
  const fileRef = useRef<HTMLInputElement>(null);

  const onLogo = async (file: File | undefined) => {
    if (!file) return;
    try {
      update({ logo: await fileToSquareDataUrl(file) });
    } catch {
      toast(t("settings.importFail", { error: file.name }), "bad");
    }
  };

  const current = r.theme.primary.toLowerCase();

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-muted">{t("settings.brandHint")}</p>

      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className="label">{t("settings.nameAr")}</span>
          <input
            className="field"
            dir="rtl"
            lang="ar"
            maxLength={40}
            value={r.name.ar}
            onChange={(e) => update({ name: { ...r.name, ar: e.target.value } })}
          />
        </label>
        <label>
          <span className="label">{t("settings.nameEn")}</span>
          <input
            className="field"
            dir="ltr"
            lang="en"
            maxLength={40}
            value={r.name.en}
            onChange={(e) => update({ name: { ...r.name, en: e.target.value } })}
          />
        </label>
        <label>
          <span className="label">{t("settings.taglineAr")}</span>
          <input
            className="field"
            dir="rtl"
            lang="ar"
            maxLength={60}
            value={r.tagline.ar}
            onChange={(e) => update({ tagline: { ...r.tagline, ar: e.target.value } })}
          />
        </label>
        <label>
          <span className="label">{t("settings.taglineEn")}</span>
          <input
            className="field"
            dir="ltr"
            lang="en"
            maxLength={60}
            value={r.tagline.en}
            onChange={(e) => update({ tagline: { ...r.tagline, en: e.target.value } })}
          />
        </label>
      </div>

      <fieldset>
        <legend className="label">{t("settings.color")}</legend>
        <div className="grid grid-cols-7 gap-2">
          {BRAND_SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              aria-label={c}
              aria-pressed={current === c.toLowerCase()}
              className="grid aspect-square min-h-11 place-items-center rounded-2xl transition-transform active:scale-90"
              style={{ background: c }}
            >
              {current === c.toLowerCase() && <Check size={20} color="#fff" strokeWidth={3} aria-hidden="true" />}
            </button>
          ))}
          <label
            className="relative grid aspect-square min-h-11 cursor-pointer place-items-center overflow-hidden rounded-2xl border-[1.5px] border-dashed border-ink/25"
            style={{ background: "conic-gradient(#f43f5e,#f59e0b,#84cc16,#06b6d4,#6366f1,#d946ef,#f43f5e)" }}
            title={t("settings.customColor")}
          >
            <span className="sr-only">{t("settings.customColor")}</span>
            <input
              type="color"
              value={r.theme.primary}
              onChange={(e) => setColor(e.target.value)}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </label>
        </div>
      </fieldset>

      <div>
        <span className="label">{t("settings.logo")}</span>
        <div className="flex items-center gap-3">
          <BrandMark size={64} />
          <div className="flex flex-1 flex-wrap gap-2">
            <button type="button" className="btn-ghost" onClick={() => fileRef.current?.click()}>
              <ImageUp size={18} aria-hidden="true" />
              {r.logo ? t("settings.logoChange") : t("settings.logoUpload")}
            </button>
            {r.logo && (
              <button type="button" className="btn-ghost" onClick={() => update({ logo: null })}>
                <RotateCcw size={18} aria-hidden="true" />
                {t("settings.logoRemove")}
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void onLogo(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
        <p className="mt-1.5 text-xs text-muted">{t("settings.logoHint")}</p>
      </div>

      <label>
        <span className="label">{t("settings.currency")}</span>
        <select className="field appearance-none" value={r.currency} onChange={(e) => setCurrency(e.target.value)}>
          {CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code} · {c.symbol[locale]}
            </option>
          ))}
        </select>
        <span className="mt-1.5 block text-xs text-muted">{t("settings.currencyHint")}</span>
      </label>
    </div>
  );
}
