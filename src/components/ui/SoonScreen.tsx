"use client";

import Link from "next/link";
import { ChevronLeft, Sparkles } from "lucide-react";
import { useT } from "@/i18n";
import type { SoonKey } from "@/lib/ui";
import { BrandMark } from "./BrandMark";

/** Full-page placeholder for a route whose phase isn't built yet (e.g. a QR link). */
export function SoonScreen({ what }: { what: SoonKey }) {
  const { t } = useT();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-paper px-6 pb-safe pt-safe text-center">
      <BrandMark size={56} />
      <div className="byo-pop grid size-24 place-items-center rounded-[30px] bg-brand-soft text-brand-text">
        <Sparkles size={44} aria-hidden="true" />
      </div>
      <h1 className="text-3xl font-bold">{t("soon.title")}</h1>
      <p className="max-w-sm text-lg font-bold">{t(`soon.${what}`)}</p>
      <p className="max-w-sm text-muted">{t("soon.body")}</p>
      <Link href="/" className="btn-dark mt-2">
        <ChevronLeft size={18} className="flip-rtl" aria-hidden="true" />
        {t("soon.backHome")}
      </Link>
    </main>
  );
}
