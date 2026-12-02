"use client";

import { useRef, useState } from "react";
import { Images, Loader2, Move, RotateCcw, Upload } from "lucide-react";
import { useT } from "@/i18n";
import { useUi } from "@/lib/ui";
import { processPhoto } from "@/lib/photo";
import { clampGeometry, photoGeometry } from "@/engine/menuEdit";
import { packBaseUrl, type AssetOverride, type AssetOverrides, type PackManifest } from "@/engine/pack";
import { GeometryEditor } from "./GeometryEditor";
import { PreviewStack } from "./PreviewStack";

type Full = Required<Pick<AssetOverride, "url" | "height" | "base" | "stack_height">>;

/** Effective image + geometry of an asset key: the override, else the bank (pack) image. */
export function effectiveImage(pack: PackManifest, key: string, ov: AssetOverride | null | undefined): Full | null {
  const meta = pack.burger[key];
  if (ov) {
    return {
      url: ov.url,
      height: ov.height ?? meta?.height ?? 60,
      base: ov.base ?? meta?.base ?? 50,
      stack_height: ov.stack_height ?? meta?.stack_height ?? 30,
    };
  }
  if (!meta) return null;
  return { url: packBaseUrl(pack.pack_id) + meta.file, height: meta.height, base: meta.base, stack_height: meta.stack_height };
}

/**
 * One image of an ingredient (a bun has two): pick from the image bank,
 * upload a photo (processed in the browser), adjust where it sits with a
 * live stack preview, or go back to the bank image.
 */
export function ImageSlot({
  pack,
  assetKey,
  label,
  bankCategory,
  value,
  onChange,
  previewKeys,
  overrides,
}: {
  pack: PackManifest;
  assetKey: string;
  label: string;
  /** Pack category offered in the bank grid (e.g. "cheese", "bun_top"). */
  bankCategory: string;
  /** Pending/stored override for this key (null/undefined = bank image). */
  value: AssetOverride | null | undefined;
  onChange: (ov: AssetOverride | null) => void;
  /** Stack used for the live preview (contains assetKey). */
  previewKeys: string[];
  /** All effective overrides (store + pending) for the preview. */
  overrides: AssetOverrides;
}) {
  const { t, pick } = useT();
  const toast = useUi((s) => s.toast);
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"none" | "bank" | "adjust">("none");
  const [busy, setBusy] = useState(false);
  const current = effectiveImage(pack, assetKey, value);
  const inBank = Boolean(pack.burger[assetKey]);
  const own = Boolean(value?.url.startsWith("data:"));

  let bank = Object.entries(pack.burger).filter(([, m]) => m.category === bankCategory);
  if (!bank.length) bank = Object.entries(pack.burger).filter(([, m]) => m.category !== "stage");

  const pickBank = (key: string) => {
    const m = pack.burger[key]!;
    if (key === assetKey) onChange(null);
    else onChange({ url: packBaseUrl(pack.pack_id) + m.file, height: m.height, base: m.base, stack_height: m.stack_height });
    setMode("none");
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const photo = await processPhoto(file, pack.canvas_width * 2);
      const scale = pack.canvas_width / photo.width;
      const g = photoGeometry(photo.coverage, photo.hasAlpha);
      const height = Math.round(photo.height * scale);
      onChange({ url: photo.url, height, ...clampGeometry(height, g.base * scale, g.stack * scale) });
      setMode("adjust");
    } catch {
      toast(t("editorsA.uploadFail"), "bad");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const previewOverrides = value ? { ...overrides, [assetKey]: value } : { ...overrides };
  if (!value) delete previewOverrides[assetKey];

  return (
    <div className="rounded-2xl border-[1.5px] border-ink/10 bg-white p-3">
      <div className="flex items-center gap-3">
        <div className="grid h-16 w-24 shrink-0 place-items-center rounded-xl bg-[repeating-conic-gradient(#f1ece6_0%_25%,#fff_0%_50%)] bg-[length:12px_12px] p-1">
          {current ? (
            // eslint-disable-next-line @next/next/no-img-element -- pack art or a data URL
            <img src={current.url} alt="" className="max-h-full w-full object-contain" />
          ) : (
            <span className="text-center text-[11px] font-bold text-bad">{t("editorsA.noImage")}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <b className="block text-sm">{label}</b>
          <span className="text-xs text-muted">{own ? t("editorsA.ownPhoto") : current ? t("editorsA.bankPhoto") : "—"}</span>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <button type="button" onClick={() => setMode(mode === "bank" ? "none" : "bank")} aria-expanded={mode === "bank"} className="btn-ghost h-10 px-3 text-[13px]">
          <Images size={15} aria-hidden="true" />
          {t("editorsA.fromBank")}
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="btn-ghost h-10 px-3 text-[13px]">
          {busy ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Upload size={15} aria-hidden="true" />}
          {busy ? t("editorsA.processing") : t("editorsA.upload")}
        </button>
        {current && (
          <button type="button" onClick={() => setMode(mode === "adjust" ? "none" : "adjust")} aria-expanded={mode === "adjust"} className="btn-ghost h-10 px-3 text-[13px]">
            <Move size={15} aria-hidden="true" />
            {t("editorsA.adjust")}
          </button>
        )}
        {value && inBank && (
          <button type="button" onClick={() => onChange(null)} className="btn-ghost h-10 px-3 text-[13px]">
            <RotateCcw size={15} aria-hidden="true" />
            {t("editorsA.backToBank")}
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/webp,image/jpeg,image/*"
          className="hidden"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
      </div>
      <p className="mt-2 text-xs text-muted">{t("editorsA.photoTip")}</p>

      {mode === "bank" && (
        <div className="mt-3">
          <b className="mb-1.5 block text-xs text-muted">{t("editorsA.bankTitle")}</b>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
            {bank.map(([key, m]) => (
              <button
                key={key}
                type="button"
                onClick={() => pickBank(key)}
                className={`flex h-[72px] flex-col items-center justify-center gap-1 rounded-xl border-2 px-1 text-[11px] font-bold ${
                  current?.url.endsWith(`/${m.file}`) ? "border-brand bg-brand-soft" : "border-transparent bg-paper"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- pack art */}
                <img src={packBaseUrl(pack.pack_id) + m.file} alt="" className="h-8 w-full object-contain" />
                <span className="line-clamp-1">{pick(m.name)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === "adjust" && current && (
        <div className="mt-3 flex flex-col gap-3">
          <div>
            <b className="block text-sm">{t("editorsA.geometryTitle")}</b>
            <p className="text-xs leading-relaxed text-muted">{t("editorsA.geometryHint")}</p>
          </div>
          <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto]">
            <GeometryEditor
              value={current}
              canvasWidth={pack.canvas_width}
              onChange={(g) => onChange({ url: current.url, height: current.height, ...g })}
            />
            <div className="flex flex-col items-center gap-1 rounded-2xl bg-[radial-gradient(circle_at_50%_40%,#fff,color-mix(in_oklab,var(--brand)_12%,var(--paper)))] p-3">
              <span className="text-xs font-bold text-muted">{t("editorsA.preview")}</span>
              <PreviewStack pack={pack} keys={previewKeys} overrides={previewOverrides} width={150} highlight={assetKey} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
