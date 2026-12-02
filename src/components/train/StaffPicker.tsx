"use client";

import Link from "next/link";
import { ChevronRight, GraduationCap } from "lucide-react";
import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useTraining } from "@/store/training";
import { BrandMark } from "@/components/ui/BrandMark";
import { LangToggle } from "@/components/ui/LangToggle";

/** No login: the trainee picks their own profile. */
export function StaffPicker() {
  const { t, pick } = useT();
  const staff = useDemo((s) => s.data.staff);
  const r = useDemo((s) => s.data.restaurant);
  const setStaff = useTraining((s) => s.setStaff);
  return (
    <div className="min-h-dvh bg-night text-night-text">
      <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-[calc(var(--safe-bottom)+24px)] pt-[calc(var(--safe-top)+14px)]">
        <header className="flex items-center gap-3">
          <Link href="/" aria-label={t("common.back")} className="grid size-11 place-items-center rounded-full bg-night-2 active:scale-95">
            <ChevronRight size={20} className="rotate-180 rtl:rotate-0" aria-hidden="true" />
          </Link>
          <BrandMark size={38} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs text-night-muted">{pick(r.name)}</div>
            <b className="text-lg">{t("train.title")}</b>
          </div>
          <LangToggle tone="dark" />
        </header>

        <div className="mt-10 flex flex-col items-center text-center">
          <div className="byo-pop grid size-20 place-items-center rounded-[26px] bg-[linear-gradient(135deg,#F5B301,var(--brand))] text-night">
            <GraduationCap size={40} aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold">{t("train.pickStaff")}</h1>
          <p className="mt-1 text-night-muted">{t("train.pickHint")}</p>
        </div>

        <ul className="mt-6 flex flex-col gap-2.5">
          {staff.map((s) => (
            <li key={s.key}>
              <button
                type="button"
                onClick={() => setStaff(s.key)}
                className="flex w-full items-center gap-3 rounded-[20px] bg-night-2 p-3 text-start active:scale-[.98]"
              >
                <span className="grid size-12 place-items-center rounded-full bg-gold text-lg font-bold text-night">{pick(s.name).slice(0, 1)}</span>
                <span className="min-w-0 flex-1">
                  <b className="block text-[17px]">{pick(s.name)}</b>
                  <span className="text-sm text-night-muted">
                    {t(`train.role_${s.role}`)}
                    {pick(s.shift) ? ` · ${pick(s.shift)}` : ""}
                  </span>
                </span>
                <ChevronRight size={20} className="text-night-muted rtl:rotate-180" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
