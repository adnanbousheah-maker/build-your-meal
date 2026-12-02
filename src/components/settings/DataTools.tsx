"use client";

import { useRef, useState } from "react";
import { Download, RotateCcw, Upload } from "lucide-react";
import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useUi } from "@/lib/ui";
import { downloadJson } from "@/lib/image";

/** Export / import the whole configured demo, and reset it to the seed. */
export function DataTools() {
  const { t } = useT();
  const exportDemo = useDemo((s) => s.exportDemo);
  const importDemo = useDemo((s) => s.importDemo);
  const resetDemo = useDemo((s) => s.resetDemo);
  const slug = useDemo((s) => s.data.restaurant.slug);
  const toast = useUi((s) => s.toast);
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirming, setConfirming] = useState(false);

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const res = importDemo(JSON.parse(await file.text()));
      if (res.ok) toast(t("settings.importDone"));
      else toast(t("settings.importFail", { error: res.error }), "bad");
    } catch (e) {
      toast(t("settings.importFail", { error: (e as Error).message }), "bad");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">{t("settings.storageNote")}</p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            downloadJson(`${slug}-demo-${new Date().toISOString().slice(0, 10)}.json`, exportDemo());
            toast(t("settings.exportDone"));
          }}
        >
          <Download size={18} aria-hidden="true" />
          {t("settings.export")}
        </button>
        <button type="button" className="btn-ghost" onClick={() => fileRef.current?.click()}>
          <Upload size={18} aria-hidden="true" />
          {t("settings.import")}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            void onImport(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>

      {confirming ? (
        <div className="byo-toast rounded-2xl border-[1.5px] border-bad/30 bg-bad/5 p-4">
          <p className="text-sm font-bold">{t("settings.resetConfirm")}</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="inline-flex h-12 flex-1 items-center justify-center rounded-full bg-bad px-4 font-bold text-white active:scale-[.97]"
              onClick={() => {
                resetDemo();
                setConfirming(false);
                toast(t("settings.resetDone"));
              }}
            >
              {t("settings.resetYes")}
            </button>
            <button type="button" className="btn-ghost flex-1" onClick={() => setConfirming(false)}>
              {t("common.cancel")}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn-ghost text-bad" onClick={() => setConfirming(true)}>
          <RotateCcw size={18} aria-hidden="true" />
          {t("settings.reset")}
        </button>
      )}
    </div>
  );
}
